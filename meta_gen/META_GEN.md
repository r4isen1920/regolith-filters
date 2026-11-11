# Meta Gen

This filter generates a `.ts` file that contains constants that define the current version of your pack.

**Requires the [gametests](https://github.com/Bedrock-OSS/regolith-filters/tree/master/gametests) filter to be installed.**

## Data

- `manifest` - gets data locally from your `manifest.json`
  - `bp`|`rp` - behavior pack or resource pack data
    - `version`
    - `min_engine_version`
- `github` - retrieves data from the current repository, if it exists
  - `commit` - the latest ID of commit pushed
  - `tag` - the latest tag, if any

## Getting the Filter

Install with: `regolith install meta_gen` or add the entry to your `filterDefinitions`:

```json
"meta_gen": {
  "url": "github.com/r4isen1920/regolith-filters",
  "version": "1.3.0"
}
```

Then define it in your profile:

```json
{
  "filter": "meta_gen"
}
```

## Usage

The purpose of this pack is to ensure that the intended recipient has the correct version loaded into their game.

```ts
import Meta from "./Meta.ts";

console.warn(
  `Scripts loaded! v${Meta.manifest.bp.version?.join(".")}, commit ID: ${Meta.github.commit}`,
);
```

## Settings

```json
{
  "outputFile": "Meta.ts",
  "syncVersionFromTag": false
}
```

### outputFile

The output file to write the generated `.ts` file to. Defaults to `Meta.ts`.

### syncVersionFromTag

Whether to sync the manifest version from the latest git tag. When enabled, the filter will:

1. Read the latest git tag
2. Validate it follows semver format (`v1.0.0` or `1.0.0`); a `-`, `_`, or `.` suffix is accepted but omitted from the synced version
3. If valid, update the header, module, and cross-pack dependency versions in each manifest
4. Write the updated versions to both BP and RP `manifest.json` files, using strings for format version 3 and arrays for format version 2; the generated manifest versions use arrays
5. If invalid or no tag exists, the git tag is ignored and manifest versions remain as-is

The `min_engine_version` and unrelated dependencies are not changed.

Defaults to `false`.

## Changelog

### 1.4.0

- Add support for manifest format version 3

### 1.3.0

- Git tags with a suffix (e.g. `1.0.0-beta`, `v1.0.0_rc1`) are now accepted by `syncVersionFromTag`; only the `major.minor.patch` part is used
- Renamed `readme.md` to `META_GEN.md`; added `filterDefinitions` install example

### 1.2.0

- `syncVersionFromTag` will also now update the dependency versions to match
- Mirror all file changes to `.regolith/tmp` folder to ensure it makes in compilation

### 1.1.1

- Fixed an issue whereby the file will not be picked up on compilation. This is done by also writing directly to the `.regolith/tmp` folder

### 1.1.0

- Added optional boolean parameter for filter: `syncVersionFromTag`
- Added and updated docstrings to exports
- Removed declarations; renamed from `Meta.d.ts` to `Meta.ts`

### 1.0.0

The first release of Meta Gen.
