"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { findNodeAtOffset, getNodePath } = require("jsonc-parser");
const {
	getLanguageService,
	TextDocument,
	isSchemaResolveError,
	ErrorCode,
} = require("vscode-json-languageservice");
const { schemaFor } = require("./catalog");

const defaultAssertions = {
	validationErrors: "error",
	unsupportedFiles: "warn",
};


//#region SETTINGS

function isObject(value) {
	return value !== null && typeof value === "object" && !Array.isArray(value);
}

function parseSettings(settings = {}) {
	if (!isObject(settings)) throw new Error("Settings must be an object.");
	for (const key of Object.keys(settings)) {
		if (!["assertions", "updateIntervalHours", "failOnError"].includes(key)) {
			throw new Error(`Unknown setting: ${key}`);
		}
	}
	const failOnError = settings.failOnError ?? false;
	if (typeof failOnError !== "boolean") {
		throw new Error("failOnError must be a boolean.");
	}
	const updateIntervalHours = settings.updateIntervalHours ?? 24;
	if (typeof updateIntervalHours !== "number" || !(updateIntervalHours >= 0)) {
		throw new Error("updateIntervalHours must be a number >= 0.");
	}
	if (settings.assertions !== undefined && !isObject(settings.assertions)) {
		throw new Error("assertions must be an object.");
	}
	const assertions = { ...defaultAssertions };
	for (const [key, value] of Object.entries(settings.assertions ?? {})) {
		if (!Object.hasOwn(defaultAssertions, key)) {
			throw new Error(`Unknown assertion: ${key}`);
		}
		if (!["error", "warn", "ignore"].includes(value)) {
			throw new Error(`assertions.${key} must be error, warn, or ignore.`);
		}
		assertions[key] = value;
	}
	return { assertions, updateIntervalHours, failOnError };
}


//#region VALIDATION

function* jsonFiles(directory) {
	for (const entry of fs
		.readdirSync(directory, { withFileTypes: true })
		.sort((left, right) => left.name.localeCompare(right.name))) {
		const file = path.join(directory, entry.name);
		if (entry.isDirectory()) yield* jsonFiles(file);
		else if (/\.(jsonc?|material)$/i.test(entry.name)) yield file;
	}
}

function formatPath(parts) {
	return parts.reduce(
		(text, part) =>
			typeof part === "number"
				? `${text}[${part}]`
				: text
					? `${text} > ${part}`
					: String(part),
		"",
	);
}

/** Validates every BP/RP JSON file against the given upstream schemas. */
async function validatePacks(
	packsPath,
	schemas,
	assertions = defaultAssertions,
	reporter = { warn: console.warn, error: console.error },
) {
	const service = getLanguageService({
		schemaRequestService: async (uri) => {
			throw new Error(`External schemas are disabled: ${uri}`);
		},
	});
	const result = {
		errors: 0,
		warnings: 0,
		ignored: 0,
		validated: 0,
		unsupported: 0,
		failedFiles: 0,
	};
	let pending = [];
	const emit = (category, pointer, message, position) => {
		const severity = assertions[category];
		if (severity === "ignore") {
			result.ignored++;
			return;
		}
		result[severity === "error" ? "errors" : "warnings"]++;
		pending.push({ severity, pointer, message, position });
	};
	// Prints one block per file; Regolith prefixes each line with its own label.
	const flush = (file) => {
		if (pending.length === 0) return;
		pending.sort(
			(left, right) =>
				(left.position?.line ?? -1) - (right.position?.line ?? -1) ||
				(left.position?.character ?? -1) - (right.position?.character ?? -1),
		);
		const locations = pending.map(({ position }) =>
			position ? `${position.line + 1}:${position.character + 1}` : "-",
		);
		const width = Math.max(...locations.map((location) => location.length));
		const lines = pending.map(({ severity, pointer, message }, index) => {
			const label = severity === "warn" ? "warning: " : "";
			const at = pointer ? `  at ${pointer}` : "";
			return `  ${locations[index].padEnd(width)}  ${label}${message}${at}`;
		});
		const hasError = pending.some(({ severity }) => severity === "error");
		if (hasError) result.failedFiles++;
		const output = [file.replace(/\\/g, "/"), ...lines].join("\n");
		(hasError ? reporter.error : reporter.warn)(output);
		pending = [];
	};
	const packs = ["BP", "RP"].filter((pack) =>
		fs.existsSync(path.join(packsPath, pack)),
	);
	if (packs.length === 0) {
		throw new Error(`No BP or RP directories found in ${path.resolve(packsPath)}.`);
	}
	for (const pack of packs) {
		const directory = path.join(packsPath, pack);
		const inputs = [...jsonFiles(directory)];
		if (!inputs.some((file) => /^manifest\.jsonc?$/i.test(path.relative(directory, file)))) {
			emit("validationErrors", "", "Pack manifest is missing.");
			flush(path.join(pack, "manifest.json"));
		}
		for (const file of inputs) {
			const relativePath = path.relative(directory, file);
			const label = path.join(pack, relativePath);
			const text = fs.readFileSync(file, "utf8").replace(/^\uFEFF/, " ");
			const document = TextDocument.create(pathToFileURL(file).href, "jsonc", 0, text);
			const parsed = service.parseJSONDocument(document);
			if (!parsed.root && parsed.syntaxErrors.length === 0) {
				emit("validationErrors", "", "Expected a JSON value.");
			}
			const schemaPath = schemaFor(pack, relativePath);
			const schema = schemaPath ? schemas.get(schemaPath) : undefined;
			if (schema) {
				result.validated++;
			} else {
				result.unsupported++;
				emit("unsupportedFiles", "", "No schema association.");
			}
			// Passing a schema explicitly prevents pack-controlled $schema downloads.
			const diagnostics = await service.doValidation(
				document,
				parsed,
				{
					comments: "ignore",
					trailingCommas: "ignore",
					schemaValidation: "error",
					schemaRequest: "error",
				},
				schema ?? {},
			);
			for (const diagnostic of diagnostics) {
				if (
					isSchemaResolveError(diagnostic.code) ||
					diagnostic.code === ErrorCode.SchemaUnsupportedFeature
				) {
					throw new Error(`Schema failure (${schemaPath}): ${diagnostic.message}`);
				}
				const offset = document.offsetAt(diagnostic.range.start);
				const node = parsed.root && findNodeAtOffset(parsed.root, offset, true);
				const pointer = node ? formatPath(getNodePath(node)) : "";
				emit("validationErrors", pointer, diagnostic.message, diagnostic.range.start);
			}
			flush(label);
		}
	}
	return result;
}

module.exports = { parseSettings, validatePacks };
