"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { ensureSchemas } = require("./schemas");

const root = path.join(__dirname, "..");

function installDependencies() {
	const { dependencies } = require("../package.json");
	const missing = Object.keys(dependencies).some((name) => {
		try {
			require.resolve(name, { paths: [root] });
			return false;
		} catch {
			return true;
		}
	});
	if (!missing) return;
	console.log("Installing filter dependencies...");
	const command = fs.existsSync(path.join(root, "package-lock.json")) ? "ci" : "install";
	const install = spawnSync("npm", [command, "--omit=dev", "--no-audit", "--no-fund"], {
		cwd: root,
		encoding: "utf8",
		shell: process.platform === "win32",
	});
	if (install.status !== 0) {
		throw new Error(
			`npm ${command} failed: ${(install.stderr || install.error?.message || "").trim()}`,
		);
	}
}

async function main() {
	installDependencies();
	const { parseSettings, validatePacks } = require("./validate");
	const settings = parseSettings(process.argv[2] ? JSON.parse(process.argv[2]) : {});
	const { commit, schemas } = await ensureSchemas({
		updateIntervalHours: settings.updateIntervalHours,
	});
	const workingPacks =
		process.env.ROOT_DIR || fs.existsSync("BP") || fs.existsSync("RP");
	const packsPath = path.resolve(workingPacks ? "." : "packs");
	const result = await validatePacks(packsPath, schemas, settings.assertions);
	//handle pluralization lol
	const plural = (count, noun) => `${count} ${noun}${count === 1 ? "" : "s"}`;
	const parts = [
		result.errors > 0
			? `${plural(result.errors, "error")} in ${plural(result.failedFiles, "file")}`
			: "no errors",
		plural(result.warnings, "warning"),
	];
	if (result.unsupported > 0) parts.push(`${result.unsupported} unsupported`);
	if (result.ignored > 0) parts.push(`${result.ignored} ignored`);
	console.log(
		`Validated ${plural(result.validated, "file")} (schemas@${commit.slice(0, 7)}): ${parts.join(", ")}.`,
	);
	if (result.errors > 0 && settings.failOnError) process.exitCode = 1;
}

main().catch((error) => {
	console.error(`FATAL ${error.message}`);
	process.exitCode = 1;
});
