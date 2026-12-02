"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { schemaPaths } = require("./catalog");

const repository = "Blockception/Minecraft-bedrock-json-schemas";
const branch = "main";
const defaultDirectory = path.join(__dirname, "..", "schemas");


//#region NETWORK

async function latestCommit(fetchImpl) {
	const headers = {
		Accept: "application/vnd.github.sha",
		"User-Agent": "regolith-schema-validate",
	};
	if (process.env.GITHUB_TOKEN) {
		headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
	}
	const response = await fetchImpl(
		`https://api.github.com/repos/${repository}/commits/${branch}`,
		{ headers },
	);
	if (!response.ok) {
		throw new Error(`GitHub API responded with HTTP ${response.status}.`);
	}
	const commit = (await response.text()).trim();
	if (!/^[0-9a-f]{40}$/.test(commit)) {
		throw new Error("GitHub API returned an invalid commit SHA.");
	}
	return commit;
}

async function download(fetchImpl, commit, target) {
	await Promise.all(
		schemaPaths.map(async (relativePath) => {
			const response = await fetchImpl(
				`https://raw.githubusercontent.com/${repository}/${commit}/${relativePath}`,
			);
			if (!response.ok) {
				throw new Error(
					`Downloading ${relativePath} failed with HTTP ${response.status}.`,
				);
			}
			const text = await response.text();
			JSON.parse(text);
			const file = path.join(target, relativePath);
			fs.mkdirSync(path.dirname(file), { recursive: true });
			fs.writeFileSync(file, text);
		}),
	);
}


//#region CACHE

function readState(directory) {
	try {
		const state = JSON.parse(
			fs.readFileSync(path.join(directory, "state.json"), "utf8"),
		);
		const complete = schemaPaths.every((relativePath) =>
			fs.existsSync(path.join(directory, relativePath)),
		);
		return complete ? state : undefined;
	} catch {
		return undefined;
	}
}

function writeState(directory, state) {
	fs.writeFileSync(
		path.join(directory, "state.json"),
		JSON.stringify(state, null, "\t") + "\n",
	);
}

/**
 * Returns upstream schemas keyed by repository path, downloading them when
 * missing or when the upstream branch has moved since the last check.
 */
async function ensureSchemas({
	directory = defaultDirectory,
	updateIntervalHours = 24,
	fetch: fetchImpl = globalThis.fetch,
	now = Date.now(),
	log = console.log,
	warn = console.warn,
} = {}) {
	let state = readState(directory);
	const due =
		!state || now - state.checkedAt >= updateIntervalHours * 3_600_000;
	if (due) {
		try {
			const commit = await latestCommit(fetchImpl);
			if (state?.commit === commit) {
				state = { commit, checkedAt: now };
				writeState(directory, state);
			} else {
				log(`Downloading schemas (Blockception@${commit.slice(0, 7)})...`);
				const temporary = `${directory}.download`;
				fs.rmSync(temporary, { recursive: true, force: true });
				await download(fetchImpl, commit, temporary);
				state = { commit, checkedAt: now };
				writeState(temporary, state);
				fs.rmSync(directory, { recursive: true, force: true });
				fs.renameSync(temporary, directory);
			}
		} catch (error) {
			if (!state) {
				throw new Error(`Could not download schemas: ${error.message}`);
			}
			warn(
				`warning: Schema update check failed; using cached schemas@${state.commit.slice(0, 7)}: ${error.message}`,
			);
		}
	}
	const schemas = new Map();
	for (const relativePath of schemaPaths) {
		schemas.set(
			relativePath,
			JSON.parse(fs.readFileSync(path.join(directory, relativePath), "utf8")),
		);
	}
	return { commit: state.commit, schemas };
}

module.exports = { ensureSchemas };
