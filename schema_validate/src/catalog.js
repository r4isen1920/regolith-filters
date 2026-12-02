"use strict";

const common = {
	"manifest.json": "general/manifest.json",
	"world_behavior_packs.json": "general/world_x_packs.json",
	"world_resource_packs.json": "general/world_x_packs.json",
	"texts/languages.json": "language/languages.json",
	"texts/language_names.json": "language/language_names.json",
};

const files = {
	BP: {
		"functions/tick.json": "behavior/functions/tick.json",
		"sounds/server_sound_definitions.json":
			"behavior/sounds/server_sound_definitions.json",
	},
	RP: {
		"biomes_client.json": "resource/biomes_client.json",
		"blocks.json": "resource/blocks.json",
		"sounds.json": "resource/sounds.json",
		"sounds/music_definitions.json": "resource/sounds/music_definitions.json",
		"sounds/sound_definitions.json": "resource/sounds/sound_definitions.json",
		"textures/flipbook_textures.json": "resource/textures/flipbook_textures.json",
		"textures/item_texture.json": "resource/textures/item_texture.json",
		"textures/terrain_texture.json": "resource/textures/terrain_texture.json",
		"textures/textures_list.json": "resource/textures/textures_list.json",
		"ui/_ui_defs.json": "resource/ui/_ui_defs.json",
		"ui/_global_variables.json": "resource/ui/_global_variables.json",
	},
};

const directories = {
	BP: {
		animation_controllers: "behavior/animation_controllers/animation_controller.json",
		animations: "behavior/animations/animations.json",
		biomes: "behavior/biomes/biomes.json",
		blocks: "behavior/blocks/blocks.json",
		"cameras/presets": "behavior/cameras/presets/cameras.json",
		dialogue: "behavior/dialogue/dialogue.json",
		dimensions: "behavior/dimensions/dimensions.json",
		entities: "behavior/entities/entities.json",
		features: "behavior/features/features.json",
		feature_rules: "behavior/feature_rules/feature_rules.json",
		items: "behavior/items/items.json",
		item_catalog: "behavior/item_catalog/crafting_item_catalog.json",
		loot_tables: "behavior/loot_tables/loot_tables.json",
		recipes: "behavior/recipes/recipes.json",
		spawn_rules: "behavior/spawn_rules/spawn_rules.json",
		trading: "behavior/trading/trading.json",
		voxel_shapes: "behavior/voxel_shapes/voxel_shape.json",
		"worldgen/jigsaw_structures": "behavior/worldgen/jigsaw_structures/jigsaw.json",
		"worldgen/processors": "behavior/worldgen/processors/processor_list.json",
		"worldgen/structure_sets": "behavior/worldgen/structure_sets/structure_set.json",
		"worldgen/template_pools": "behavior/worldgen/template_pools/template_pool.json",
	},
	RP: {
		animation_controllers: "resource/animation_controllers/animation_controller.json",
		animations: "resource/animations/actor_animation.json",
		atmospherics: "resource/atmospherics/atmospherics.json",
		attachables: "resource/attachables/attachables.json",
		biomes: "resource/biomes/biomes.json",
		block_culling: "resource/block_culling/block_culling.json",
		color_grading: "resource/color_grading/color_grading.json",
		entity: "resource/entity/entity.json",
		fogs: "resource/fog/fog.json",
		items: "resource/items/items.json",
		lighting: "resource/lighting/lighting.json",
		local_lighting: "resource/local_lighting/local_lighting.json",
		materials: "resource/materials/materials.json",
		models: "resource/models/entity/model_entity.json",
		particles: "resource/particles/particles.json",
		pbr: "resource/pbr/pbr.json",
		point_lights: "resource/point_lights/point_lights.json",
		render_controllers: "resource/render_controllers/render_controllers.json",
		shadows: "resource/shadows/shadows.json",
		ui: "resource/ui/ui.json",
		water: "resource/water/water.json",
	},
};

function schemaFor(pack, relativePath) {
	const file = relativePath.replace(/\\/g, "/").replace(/\.jsonc$/i, ".json");
	if (Object.hasOwn(common, file)) return common[file];
	if (Object.hasOwn(files[pack], file)) return files[pack][file];
	if (pack === "RP" && file.startsWith("textures/")) {
		if (file.endsWith(".texture_set.json")) {
			return "resource/textures/texture_set.json";
		}
		if (file.slice("textures/".length).includes("/")) {
			return "resource/textures/ui_texture_definition.json";
		}
	}
	for (const [directory, schema] of Object.entries(directories[pack])) {
		if (file.startsWith(`${directory}/`)) return schema;
	}
	return undefined;
}

const schemaPaths = [
	...new Set([
		...Object.values(common),
		...Object.values(files.BP),
		...Object.values(files.RP),
		...Object.values(directories.BP),
		...Object.values(directories.RP),
		"resource/textures/texture_set.json",
		"resource/textures/ui_texture_definition.json",
	]),
].sort();

module.exports = { schemaFor, schemaPaths };
