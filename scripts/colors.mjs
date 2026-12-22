import { DEFAULT_COLORS } from "./logic.mjs";

const ID = "campaign-status-rings";
const { ApplicationV2 } = foundry.applications.api;
const esc = text => foundry.utils.escapeHTML(String(text));

export class ColorConfig extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "campaign-status-rings-colors",
    tag: "form",
    classes: ["campaign-status-rings-colors"],
    window: { title: "Condition Colors", icon: "fa-solid fa-palette", contentClasses: ["standard-form"] },
    position: { width: 520, height: 640 },
    form: { handler: ColorConfig.#save, closeOnSubmit: true },
    actions: { reset: ColorConfig.#reset }
  };

  async _renderHTML() {
    const colors = { ...DEFAULT_COLORS, ...game.settings.get(ID, "colors") };
    const ids = new Set([...Object.keys(DEFAULT_COLORS), ...Object.keys(CONFIG.statusEffects)]);
    const fallback = game.settings.get(ID, "defaultColor");
    const rows = [...ids].filter(id => CONFIG.statusEffects[id])
      .map(id => ({ id, name: game.i18n.localize(CONFIG.statusEffects[id].name ?? id), img: CONFIG.statusEffects[id].img }))
      .sort((a, b) => a.name.localeCompare(b.name));
    const row = (id, name, color, img, preset) => `<label class="cr-row">
      ${img ? `<img src="${esc(img)}" alt="">` : "<span></span>"}<span>${esc(name)}</span>
      <input type="color" name="${esc(id)}" value="${esc(color)}" data-default="${esc(preset)}"></label>`;
    return `<div class="cr-grid">
      ${row("_default", "Everything else", fallback, null, "#e0e0e0")}
      ${rows.map(r => row(r.id, r.name, colors[r.id] ?? fallback, r.img, DEFAULT_COLORS[r.id] ?? "#e0e0e0")).join("")}
    </div>
    <footer class="form-footer">
      <button type="button" data-action="reset"><i class="fa-solid fa-rotate-left"></i> Reset to defaults</button>
      <button type="submit"><i class="fa-solid fa-save"></i> Save</button>
    </footer>`;
  }

  _replaceHTML(result, content) {
    content.innerHTML = result;
  }

  /** Puts the defaults back in the form. Nothing is stored until Save. */
  static #reset() {
    for ( const input of this.element.querySelectorAll("input[type=color]") ) input.value = input.dataset.default;
  }

  static async #save(event, form) {
    const changed = {};
    const oldFallback = game.settings.get(ID, "defaultColor");
    let fallback = oldFallback;
    for ( const { name, value } of form.querySelectorAll("input[type=color]") ) {
      if ( name === "_default" ) fallback = value;
      // Only real changes are stored. Statuses without a preset keep following "Everything else".
      else if ( value !== (DEFAULT_COLORS[name] ?? oldFallback) ) changed[name] = value;
    }
    await game.settings.set(ID, "defaultColor", fallback);
    await game.settings.set(ID, "colors", changed);
  }
}
