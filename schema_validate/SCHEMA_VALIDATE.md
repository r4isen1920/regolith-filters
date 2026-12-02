# Schema Validate

This filter validates and reports JSON files' schemas.

## Schemas

The filter itself does not supply its own schemas. Instead, it is checked against [Blockception schemas](https://github.com/Blockception/Minecraft-bedrock-json-schemas). Should you wish to rectify issues or improve the schemas themselves, please refer to their [CONTRIBUTING page](https://github.com/Blockception/Minecraft-bedrock-json-schemas/blob/main/CONTRIBUTING.md) and make a [PR](https://github.com/Blockception/Minecraft-bedrock-json-schemas/pulls) on their repository.

Schemas themselves subject to their COPYRIGHT.

## Getting the Filter

Install with: `regolith install schema_validate` or add the entry to your `filterDefinitions`:

```json
"schema_validate": {
  "url": "github.com/r4isen1920/regolith-filters",
  "version": "1.0.0"
}
```

Then define it in your profile:

```json
{
	"filter": "schema_validate"
}
```

## Settings

```json
{
	"filter": "schema_validate",
	"settings": {
		"failOnError": false,
		"updateIntervalHours": 24,
		"assertions": {
			"validationErrors": "error",
			"unsupportedFiles": "warn"
		}
	}
}
```

### `failOnError`

bool.

When set to `true`, terminates compilation until all "ERROR" [assertions](#assertions) are resolved.

### `updateIntervalHours`

number.

Interval in hours before fetching for new updated schemas.

### `assertions`

enum: `error`, `warn`, and `ignore`.

| Assertion          | Checks                                         |
| ------------------ | ---------------------------------------------- |
| `validationErrors` | General schema failures.                       |
| `unsupportedFiles` | JSON files without a known schema association. |

## Changelog

### 1.0.0

The first release of Schema Validate.
