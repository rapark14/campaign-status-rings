import { DEFAULT_COLORS, mainStatus, pickColor } from "./logic.mjs";
import { drawRing } from "./render.mjs";
import { ColorConfig } from "./colors.mjs";

const ID = "campaign-status-rings";
const TOKEN = "foundry.canvas.placeables.Token.prototype";
const get = key => game.settings.get(ID, key);

/** Actor types that start without a ring: around a whole ship or cart it only gets in the way. */
const OFF_BY_DEFAULT = new Set(["vehicle"]);
const typeKey = type => `type-${type}`;

/** Whether this token shows a ring: on for this user, and on for its type of actor. */
function hasRing(token) {
  if ( !get("enabled") ) return false;
  const type = token.actor?.type;
  return !game.settings.settings.has(`${ID}.${typeKey(type)}`) || get(typeKey(type));
}

/** Icon sprite -> { effect, status } */
const sources = new WeakMap();

const redrawAll = foundry.utils.debounce(() => {
  for ( const token of canvas.tokens?.placeables ?? [] ) token.renderFlags.set({ redrawEffects: true });
}, 50);

Hooks.once("init", () => {
  const reg = (key, data) => game.settings.register(ID, key, { config: true, onChange: redrawAll, ...data });
  reg("enabled", {
    name: "Show status rings", scope: "client", type: Boolean, default: true,
    hint: "Turn this off to get Foundry's normal effect icons back. Only affects your own screen."
  });
  reg("thickness", {
    name: "Ring thickness", scope: "client", type: Number, default: 6, range: { min: 2, max: 16, step: 1 }
  });
  reg("offset", {
    name: "Ring distance", scope: "client", type: Number, default: 0, range: { min: -20, max: 40, step: 1 },
    hint: "0 sits right against the token's edge. Raise it if the ring overlaps a turn marker, lower it to tuck the ring inside."
  });
  reg("iconSize", {
    name: "Icon size", scope: "client", type: Number, default: 16, range: { min: 0, max: 32, step: 1 },
    hint: "0 hides the icons and shows only the colors."
  });
  reg("hoverNames", {
    name: "Show names on hover", scope: "client", type: Boolean, default: true,
    hint: "Lists a token's effects above it while you hover over it."
  });
  reg("playerNames", {
    name: "Names players see on other tokens", scope: "world", type: String, default: "conditions",
    choices: { none: "None", conditions: "Conditions only", all: "All effects" },
    hint: "Players always see every name on tokens they can observe."
  });
  reg("defaultColor", { config: false, scope: "world", type: String, default: "#e0e0e0" });
  reg("colors", { config: false, scope: "world", type: Object, default: {} });
  game.settings.registerMenu(ID, "colorMenu", {
    name: "Condition colors", label: "Edit colors", icon: "fa-solid fa-palette", type: ColorConfig, restricted: true,
    hint: "Pick the color for each condition. Everyone in the world sees the same colors."
  });

  libWrapper.register(ID, `${TOKEN}._drawEffects`, drawEffects, "WRAPPER");
  libWrapper.register(ID, `${TOKEN}._refreshEffects`, refreshEffects, "MIXED");
});

/** One switch for each type of actor the system (or a module) has. Registered once their names can be translated. */
Hooks.once("i18nInit", () => {
  for ( const type of game.documentTypes.Actor ) {
    if ( type === CONST.BASE_DOCUMENT_TYPE ) continue;
    const key = CONFIG.Actor.typeLabels?.[type] ?? "";
    const label = game.i18n.has(key) ? game.i18n.localize(key) : type;
    game.settings.register(ID, typeKey(type), {
      name: `Rings on: ${label}`, scope: "world", config: true, type: Boolean, default: !OFF_BY_DEFAULT.has(type), onChange: redrawAll,
      hint: "Off: these tokens keep Foundry's normal effect icons, for everyone."
    });
  }
});

Hooks.on("hoverToken", token => updateLabel(token));

/** Let Foundry load the icons as usual, then remember which effect each one came from. */
async function drawEffects(wrapped, ...args) {
  // Same filter as Token#_drawEffects, which stores each effect's index as its icon's zIndex.
  const SHOW = CONST.ACTIVE_EFFECT_SHOW_ICON;
  const effects = this.actor?.appliedEffects.filter(e => (e.showIcon === SHOW.ALWAYS)
    || ((e.showIcon === SHOW.CONDITIONAL) && e.isTemporary)) ?? [];
  const result = await wrapped(...args);
  if ( this.destroyed || !this.effects ) return result;
  for ( const icon of ringIcons(this) ) {
    const effect = effects[icon.zIndex];
    if ( effect ) sources.set(icon, { effect, status: mainStatus(effect, CONFIG.statusEffects) });
  }
  return result;
}

/** Everything in the effects container except the background, the big overlay and our label. */
function ringIcons(token) {
  const { bg, overlay, conditionRingLabel: label, children } = token.effects;
  return children.filter(c => (c !== bg) && (c !== overlay) && (c !== label));
}

function refreshEffects(wrapped, ...args) {
  if ( !hasRing(this) ) return wrapped(...args);
  const { effects } = this;
  const { width, height } = this.document.getSize();

  if ( effects.overlay ) {
    effects.overlay.width = effects.overlay.height = Math.min(width, height) * 0.6;
    effects.overlay.anchor.set(0.5, 0.5);
    effects.overlay.position.set(width / 2, height / 2);
  }

  const colors = { ...DEFAULT_COLORS, ...get("colors") };
  const fallback = get("defaultColor");
  const entries = ringIcons(this).map(icon => {
    const { effect, status } = sources.get(icon) ?? {};
    return { icon, color: pickColor(status, effect?.tint?.css ?? effect?.tint, colors, fallback) };
  });
  effects.conditionRingReach = drawRing(effects.bg, entries, {
    width, height, scale: canvas.dimensions.uiScale,
    thickness: get("thickness"), offset: get("offset"), iconSize: get("iconSize")
  });
  updateLabel(this);
}

/** Effect names this user may read on this token. */
function visibleNames(token) {
  const mode = get("playerNames");
  const full = game.user.isGM || (mode === "all") || token.actor?.testUserPermission(game.user, "OBSERVER");
  const names = ringIcons(token).map(icon => {
    const { effect, status } = sources.get(icon) ?? {};
    if ( full ) return effect?.name;
    return mode === "conditions" ? CONFIG.statusEffects[status]?.name : null;
  });
  return [...new Set(names.filter(Boolean))];
}

function updateLabel(token) {
  const { effects } = token;
  if ( !effects || effects.destroyed ) return;
  if ( effects.conditionRingLabel ) {
    if ( !effects.conditionRingLabel.destroyed ) effects.conditionRingLabel.destroy();
    effects.conditionRingLabel = null;
  }
  if ( !token.hover || !hasRing(token) || !get("hoverNames") ) return;
  const names = visibleNames(token);
  if ( !names.length ) return;

  const s = canvas.dimensions.uiScale;
  const style = CONFIG.canvasTextStyle.clone();
  style.fontSize = 18 * s;
  style.align = "center";
  const label = new foundry.canvas.containers.PreciseText(names.join("\n"), style);
  label.eventMode = "none";
  label.anchor.set(0.5, 1);
  // Clear the elevation text, which Foundry draws just above the token.
  const elevation = token.tooltip?.text ? token.tooltip.height : 0;
  label.position.set(token.document.getSize().width / 2, -Math.max(effects.conditionRingReach ?? 0, elevation) - (4 * s));
  effects.conditionRingLabel = effects.addChild(label);
}
