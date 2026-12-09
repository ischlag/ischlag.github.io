/* Token importer: page logic (French). Needs model.js loaded first (global TokenModel). */
(function () {
  "use strict";

  var M = window.TokenModel;
  var SCENARIOS = [
    { key: "today", label: "Aujourd'hui", defaults: M.defaultsToday },
    { key: "future", label: "2030", defaults: M.defaults2030 }
  ];
  var state = {};
  var DEFAULTS = {};
  SCENARIOS.forEach(function (sc) { state[sc.key] = sc.defaults(); DEFAULTS[sc.key] = sc.defaults(); });

  // Reference system and model for the summary, power and cost steps.
  var ref = { sys: 0, model: 0 };

  // ---- French labels for TokenModel entities -----------------------------

  var SIZE_LABELS = {
    micro: "Micro-entreprises (1 à 9 emplois)",
    small: "Petites entreprises (10 à 49 emplois)",
    medium: "Moyennes entreprises (50 à 249 emplois)",
    large: "Grandes entreprises (250 emplois et plus)"
  };
  var SIZE_SHORT = {
    micro: "Micro (1 à 9)",
    small: "Petites (10 à 49)",
    medium: "Moyennes (50 à 249)",
    large: "Grandes (250 et plus)"
  };
  var TIER_LABELS = {
    none: "Aucune utilisation significative",
    chat: "Utilisateurs de chat",
    agent: "Utilisateurs d'agents",
    power: "Utilisateurs intensifs d'agents"
  };
  var MODEL_SIZE = {
    kimi: "2 800 Md total, 104 Md actifs",
    muse: "816 Md total, 42 Md actifs",
    flash: "552 Md total, 16 Md actifs"
  };
  function unitSg(sys) { return sys.unit === "rack" ? "rack" : "nœud"; }
  function unitPl(sys) { return sys.unit === "rack" ? "racks" : "nœuds"; }
  function powerTextFr(t) {
    return String(t).replace(/^about /, "environ ").replace(/ to /, " à ").replace(/\./g, ",");
  }

  // ---- Number formatting -------------------------------------------------

  function commas(s) {
    var parts = String(s).split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
    return parts.join(",");
  }
  function fixed(v, d) { return commas(v.toFixed(d)); }
  function int(v) { return commas(Math.round(v)); }
  // Round to three significant figures, written out in full.
  function sig3(v) {
    if (v === 0) return "0";
    var mag = Math.pow(10, Math.floor(Math.log10(Math.abs(v))) - 2);
    if (mag < 1) return commas(String(Number(v.toPrecision(3))));
    return commas(Math.round(v / mag) * mag);
  }
  function scaled(v) { return v < 99.95 ? fixed(v, 1) : int(v); }

  function tokens(v) {
    if (v >= 1e12) return fixed(v / 1e12, 2) + " billions";
    if (v >= 1e9) return scaled(v / 1e9) + " milliards";
    if (v >= 1e6) return scaled(v / 1e6) + " millions";
    return sig3(v);
  }
  function people(v) {
    if (v >= 1e6) return fixed(v / 1e6, 2) + " millions";
    return sig3(v);
  }
  function rate(v) {
    if (v >= 1e9) return fixed(v / 1e9, 2) + " Md tok/s";
    if (v >= 1e6) return fixed(v / 1e6, 2) + " M tok/s";
    return sig3(v) + " tok/s";
  }
  function money(prefix, v) {
    if (v >= 1e12) return prefix + fixed(v / 1e12, 2) + " T";
    if (v >= 1e9) return prefix + fixed(v / 1e9, 1) + " Md";
    if (v >= 1e7) return prefix + int(v / 1e6) + " M";
    if (v >= 1e6) return prefix + fixed(v / 1e6, 1) + " M";
    return prefix + int(v);
  }
  function chf(v) { return money("CHF ", v); }
  function usd(v) { return money("$", v); }
  function mw(v) { return v < 99.95 ? fixed(v, 1) : int(v); }
  function gw(mwVal) {
    var g = mwVal / 1000;
    return (g < 0.0995 ? fixed(g, 3) : fixed(g, 2)) + " GW";
  }
  function mwh(v) { return v < 9.95 ? fixed(v, 1) : int(v); }
  function twh(v) { return v < 0.995 ? fixed(v, 2) : (v < 99.95 ? fixed(v, 1) : int(v)); }
  function pct(r) {
    var v = r * 100;
    return (v < 0.995 ? fixed(v, 2) : (v < 9.95 ? fixed(v, 1) : int(v))) + "\u00a0%";
  }
  // A ratio as "34 %" below one and "1,6 fois" above.
  function mult(r) { return r < 0.9995 ? pct(r) : (r < 9.95 ? fixed(r, 1) : int(r)) + " fois"; }
  // Cost of one system, given in million USD: "5 M$", "6,5 M$", "0,40 M$".
  function unitCost(m) { return (m >= 1 ? String(m).replace(".", ",") : m.toFixed(2).replace(".", ",")) + " M$"; }
  function range(pair, f) {
    var a = f(pair[0]), b = f(pair[1]);
    return a === b ? a : a + " à " + b;
  }
  function plain(v) { return String(Math.round(v * 10) / 10).replace(".", ","); }
  // Value shown in an input field: keep dot decimal separator for HTML number inputs.
  function val(v) { return String(v >= 100 ? Math.round(v * 10) / 10 : Math.round(v * 1000) / 1000); }
  function fmtVal(v, fmt) { return fmt ? commas(val(v)) : val(v); }
  function parseInput(t) {
    var raw = String(t.value);
    if (t.dataset && t.dataset.fmt) raw = raw.replace(/[\s\u00a0\u202f'_,.]/g, "");
    return parseFloat(raw);
  }
  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  // ---- Small building blocks ---------------------------------------------

  function setHtml(id, html) {
    var el = document.getElementById(id);
    if (el) el.innerHTML = html;
  }
  function setText(id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  // A large numeral with a small label above and an optional note below.
  function figure(label, value, note) {
    return '<div class="fig"><div class="fig-l">' + label + '</div><div class="fig-v">' + value + "</div>" +
      (note ? '<div class="fig-n">' + note + "</div>" : "") + "</div>";
  }

  // One horizontal stacked bar. parts: [{cls, frac}]. Purely visual; the
  // numbers are always given as text next to it.
  function stack(parts) {
    var h = '<div class="stack" aria-hidden="true">';
    parts.forEach(function (p) {
      if (p.frac > 0) h += '<span class="seg ' + p.cls + '" style="width:' + (p.frac * 100).toFixed(3) + '%"></span>';
    });
    return h + "</div>";
  }

  // Horizontal bars on a shared linear scale.
  // rows: [{label, value: number or [low, high], text, cls}]
  function bars(rows, max, cls) {
    var h = '<div class="bars' + (cls ? " " + cls : "") + '">';
    rows.forEach(function (r) {
      var lo = Array.isArray(r.value) ? r.value[0] : r.value;
      var hi = Array.isArray(r.value) ? r.value[1] : r.value;
      var wl = max > 0 ? Math.min(100, lo / max * 100) : 0;
      var wh = max > 0 ? Math.min(100, hi / max * 100) : 0;
      h += '<div class="bar-row"><span class="bar-l">' + r.label + "</span>" +
        '<span class="bar-t" aria-hidden="true">' +
        (wh > wl ? '<span class="bar-f ' + r.cls + ' soft" style="width:' + wh.toFixed(3) + '%"></span>' : "") +
        '<span class="bar-f ' + r.cls + '" style="width:' + wl.toFixed(3) + '%"></span></span>' +
        '<span class="bar-v">' + r.text + "</span></div>";
    });
    return h + "</div>";
  }

  // ---- Controls ----------------------------------------------------------

  // Explanation of a default, taken from the hidden notes in index.html and
  // shown between a control's label and its input.
  function why(sc, key) {
    var e = document.getElementById("why-" + sc + "-" + key);
    var t = e && e.innerHTML;
    if (typeof t !== "string" || !t.trim()) return "";
    return '<details class="why-box"><summary>Pourquoi ?</summary><p class="ctl-why">' + t + "</p></details>";
  }

  // A labelled number field, with a slider when o.smax is given.
  function ctl(sc, field, label, value, o) {
    var id = sc + "-" + field;
    var common = ' data-scenario="' + sc + '" data-field="' + field + '"';
    var fmt = !!o.wide;
    var disp = fmtVal(value, fmt);
    var defDisp = fmtVal(defaultField(sc, field), fmt);
    var h = '<div class="ctl' + (o.strong ? " ctl-strong" : "") + '"><label for="' + id + '">' + label + "</label>" +
      why(sc, field) + '<div class="ctl-in">';
    if (o.smax !== undefined) {
      h += '<input type="range" id="' + id + '-r"' + common + ' min="' + (o.smin || 0) + '" max="' + o.smax +
        '" step="' + (o.sstep || o.step) + '" value="' + val(value) + '" aria-label="' + esc(label) + ', curseur">';
    }
    h += '<span class="num">' + (o.pre ? '<span class="unit">' + o.pre + "</span>" : "") +
      (fmt
        ? '<input type="text" inputmode="numeric" id="' + id + '"' + common + ' data-fmt="1" data-step="' + o.step +
          '" value="' + disp + '" class="wide num-fmt">'
        : '<input type="number" inputmode="decimal" id="' + id + '"' + common +
          ' min="' + (o.min || 0) + '"' + (o.max !== undefined ? ' max="' + o.max + '"' : "") +
          ' step="' + o.step + '" value="' + disp + '">') +
      (o.unit ? '<span class="unit">' + o.unit + "</span>" : "") + "</span>" +
      '<button type="button" class="ctl-reset" data-scenario="' + sc + '" data-reset-field="' + field +
      '" title="Réinitialiser par défaut (' + defDisp + (o.unit ? " " + o.unit : "") +
      ')" aria-label="Réinitialiser par défaut (' + defDisp + ')" hidden>&#8634;</button></div></div>';
    return h;
  }
  function derived(sc, name) {
    return '<p class="derived" id="' + sc + "-d-" + name + '"></p>';
  }
  function tierHead(cls, title, text) {
    return '<h4 class="tier-h"><span class="sw ' + cls + '" aria-hidden="true"></span>' + title + "</h4>" +
      (text ? '<p class="tier-p">' + text + "</p>" : "");
  }

  function peopleControls(sc) {
    var s = state[sc];
    return '<div class="tier"><h4 class="tier-h">Combien de personnes dans chaque catégorie ?</h4>' +
      '<p class="tier-p">Définissez la part de chaque catégorie. Le reste n\'a aucune utilisation significative.</p>' +
      ctl(sc, "shareChat", "Utilisateurs de chat", s.shareChat, { max: 100, step: 0.1, unit: "%", smax: 100, sstep: 0.5, strong: true }) +
      derived(sc, "n-chat") +
      ctl(sc, "shareAgent", "Utilisateurs d'agents", s.shareAgent, { max: 100, step: 0.1, unit: "%", smax: 50, sstep: 0.5, strong: true }) +
      derived(sc, "n-agent") +
      ctl(sc, "sharePower", "Utilisateurs intensifs d'agents", s.sharePower, { max: 100, step: 0.1, unit: "%", smax: 20, sstep: 0.1, strong: true }) +
      derived(sc, "n-power") +
      derived(sc, "none") + "</div>" +

      '<div class="tier">' + tierHead("t-chat", "Dans quelle mesure un utilisateur de chat utilise-t-il l'IA ?", "Pose des questions à un assistant conversationnel et travaille avec ses réponses.") +
      ctl(sc, "chatMinutes", "Temps passé à interagir", s.chatMinutes, { step: 1, unit: "min par jour", smax: 240, sstep: 5 }) +
      ctl(sc, "chatTokHour", "Sortie du modèle par heure d'interaction", s.chatTokHour, { step: 500, unit: "tokens", wide: true }) +
      derived(sc, "chat") + "</div>" +

      '<div class="tier"><h4 class="tier-h">Combien de tokens un agent produit-il par heure ?</h4>' +
      '<p class="tier-p">Un agent fonctionnant pendant une heure, attente des outils et de la personne incluse.</p>' +
      ctl(sc, "agentTokHour", "Tokens de sortie par heure-agent", s.agentTokHour, { step: 1000, unit: "tokens", smax: 108000, sstep: 1000, wide: true }) +
      derived(sc, "agent-hour") + "</div>" +

      '<div class="tier">' + tierHead("t-agent", "Dans quelle mesure un utilisateur d'agents utilise-t-il l'IA ?", "Fait tourner un agent d'IA en arrière-plan pendant une partie de la journée.") +
      ctl(sc, "agentHours", "Heures par jour de fonctionnement des agents", s.agentHours, { max: 24, step: 0.5, unit: "heures par jour", smax: 12, sstep: 0.5 }) +
      ctl(sc, "agentParallel", "Agents actifs simultanément, en moyenne", s.agentParallel, { step: 0.1, unit: "agents", smax: 10, sstep: 0.5 }) +
      derived(sc, "agent") + "</div>" +

      '<div class="tier">' + tierHead("t-power", "Dans quelle mesure un utilisateur intensif d'agents utilise-t-il l'IA ?", "Surtout des ingénieurs logiciels qui dirigent plusieurs agents toute la journée.") +
      ctl(sc, "powerHours", "Heures par jour de fonctionnement des agents", s.powerHours, { max: 24, step: 0.5, unit: "heures par jour", smax: 12, sstep: 0.5 }) +
      ctl(sc, "powerParallel", "Agents actifs simultanément, en moyenne", s.powerParallel, { step: 0.1, unit: "agents", smax: 10, sstep: 0.5 }) +
      derived(sc, "power") + "</div>" +

      '<p class="reset"><button type="button" data-scenario="' + sc + '" data-reset="1">Réinitialiser toutes les valeurs ' +
      (sc === "today" ? "d'aujourd'hui" : "de 2030") + "</button></p>";
  }

  function agentControls(sc) {
    var s = state[sc];
    return '<div class="tier"><h4 class="tier-h">Combien d\'agents autonomes, et combien travaillent-ils ?</h4>' +
      ctl(sc, "agentsPer100", "Agents autonomes pour 100 actifs", s.agentsPer100, { step: 0.1, unit: "agents", smax: 20, sstep: 0.1 }) +
      ctl(sc, "alwaysOnHours", "Heures par jour durant lesquelles un agent autonome travaille", s.alwaysOnHours, { max: 24, step: 0.5, unit: "heures par jour", smax: 24, sstep: 0.5 }) +
      derived(sc, "agent-equiv") + "</div>";
  }

  function overheadControls(sc) {
    return '<div class="tier">' +
      ctl(sc, "overhead", "Surcoût énergétique pour le refroidissement et le bâtiment", state[sc].overhead, { min: 0, max: 200, step: 1, unit: "%", smax: 60, sstep: 1 }) +
      "</div>";
  }

  function costControls(sc) {
    return '<div class="tier">' +
      ctl(sc, "price", "Prix de l'électricité", state[sc].price, { step: 0.01, pre: "CHF", unit: "par kWh", smax: 0.5, sstep: 0.01 }) +
      "</div>";
  }

  var CONTROL_BOXES = [
    ["people-", peopleControls], ["agents-", agentControls], ["over-", overheadControls], ["cost-", costControls]
  ];
  function renderControls(sc) {
    CONTROL_BOXES.forEach(function (b) { setHtml(b[0] + sc, b[1](sc)); });
  }

  var speed = M.DEFAULT_SPEED;

  function speedButtons() {
    var h = '<p class="speed-l" id="speed-l">Choisir la vitesse cible (tokens par seconde par utilisateur)</p>' +
      '<div class="speed-pick" role="group" aria-labelledby="speed-l">';
    M.SPEEDS.forEach(function (v) {
      h += '<button type="button" data-speed="' + v + '" aria-pressed="' + (v === speed ? "true" : "false") + '">' + v +
        (v === M.DEFAULT_SPEED ? " (par défaut)" : "") + "</button>";
    });
    return h + "</div>";
  }

  // The citation is kept in index.html so that its number follows the reference list.
  function cite(key) {
    var e = document.getElementById("cite-" + key);
    return e && typeof e.innerHTML === "string" ? e.innerHTML : "";
  }
  function citeVllm() { return cite("vllm"); }

  // Notes under the systems chart, written from the rows actually used.
  function systemNotes(r) {
    var est = [], fail = [], above = [], notRun = [];
    r.systems.forEach(function (sys) {
      sys.rows.forEach(function (row, j) {
        var name = M.MODELS[j].label + " sur " + sys.label.replace(/ (NVL72|8-GPU)$/, "");
        if (row.kind === "estimate") est.push(int(row.tps[0]) + " à " + int(row.tps[1]));
        else if (row.kind === "below-target") fail.push(name + " (point mesuré le plus rapide : " + row.at + ", avec " + row.tps[0] + " tokens de sortie par seconde et par puce)");
        else if (row.kind === "not-run") notRun.push(name);
        else if (row.at !== r.speed) above.push(name + " à " + row.at);
      });
    });
    function list(a) { return a.length > 1 ? a.slice(0, -1).join(", ") + " et " + a[a.length - 1] : a[0]; }
    var h = "";
    if (est.length) h += "<p><strong>(estimation)</strong> InferenceX ne dispose d'aucun résultat pour DeepSeek V4.1 Flash sur Vera Rubin. La fourchette est notre propre estimation de " + est[0] +
      " tokens de sortie par seconde et par puce. Nous la déduisons d'" +
      "une mesure vLLM sur un rack Vera Rubin, publiée le 12 novembre 2026" + citeVllm() + ". La mesure compte tous les tokens. Convertie en tokens de sortie, elle donne" +
      " environ 12 400 par puce à 387 tokens par seconde par utilisateur et environ 18 800 au pic. Toutes les vitesses proposées ici sont inférieures à 387, donc nous utilisons la même fourchette pour toutes.</p>";
    if (fail.length) h += "<p><strong>*</strong> Ces systèmes n'atteignent " + r.speed + " tokens par seconde par utilisateur dans aucun résultat InferenceX : " + list(fail) +
      ". La ligne montre ce qu'impliquerait le débit à ce point. Le système ne peut pas servir le modèle à la vitesse choisie.</p>";
    if (notRun.length) h += "<p><strong>**</strong> Non mesuré sur InferenceX : " + list(notRun) + ". Aucun chiffre n'est affiché.</p>";
    if (above.length) h += "<p>Pour certains systèmes, InferenceX ne dispose pas de résultat aussi lent que " + r.speed + " tokens par seconde par utilisateur. Nous utilisons alors le résultat le plus lent qui existe : " + list(above) +
      ". Toutes les autres valeurs sont interpolées entre les deux résultats InferenceX voisins.</p>";
    else h += "<p>Toutes les valeurs sont interpolées entre les deux résultats InferenceX voisins.</p>";
    return h;
  }

  function refSelects() {
    var h = '<div class="ref-pick"><div class="ctl"><label for="ref-system">Système</label><select id="ref-system">';
    M.SYSTEMS.forEach(function (s, i) {
      h += '<option value="' + i + '"' + (i === ref.sys ? " selected" : "") + ">" + esc(s.label) + " (" + unitSg(s) + ")</option>";
    });
    h += '</select></div><div class="ctl"><label for="ref-model">Modèle servi</label><select id="ref-model">';
    [2, 1, 0].forEach(function (i) {
      var m = M.MODELS[i];
      h += '<option value="' + i + '"' + (i === ref.model ? " selected" : "") + ">" + esc(m.label) +
        [" (grand, 104 Md actifs)", " (moyen, 42 Md actifs)", " (petit, 16 Md actifs)"][i] + "</option>";
    });
    return h + '</select></div><p class="ref-note">La comparaison ci-dessous et la conclusion dépendent de cette sélection.</p></div>';
  }

  // ---- Step outputs ------------------------------------------------------

  var TIER_CLS = { none: "t-none", chat: "t-chat", agent: "t-agent", power: "t-power" };

  function updateDerived(sc, r) {
    var t = r.tiers;
    setText(sc + "-d-none", "Aucune utilisation significative : les " + plain(t[0].share) + "\u00a0% restants, soit " + people(t[0].people) + " personnes.");
    ["chat", "agent", "power"].forEach(function (k, i) {
      var x = t[i + 1];
      setText(sc + "-d-n-" + k, people(x.people) + " personnes");
      var inp = r.input, how;
      if (k === "chat") {
        how = plain(inp.chatMinutes) + " minutes × " + int(inp.chatTokHour) + " tokens par heure";
      } else {
        var hrs = k === "agent" ? inp.agentHours : inp.powerHours, par = k === "agent" ? inp.agentParallel : inp.powerParallel;
        how = plain(hrs) + " heures × " + plain(par) + (par === 1 ? " agent × " : " agents × ") + int(inp.agentTokHour) + " tokens par heure-agent";
      }
      setText(sc + "-d-" + k, how + " = " + sig3(x.perPerson) + " tokens de sortie par jour et par personne");
    });
    setText(sc + "-d-agent-equiv", plain(r.input.alwaysOnHours) + " heures × " + int(r.input.agentTokHour) + " tokens par heure-agent = " + sig3(r.input.tokensPerAgent) + " tokens de sortie par jour et par agent");
    var maxPerHour = r.speed * 3600;
    setText(sc + "-d-agent-hour", plain(r.agentHourTokens / maxPerHour * 100) + "\u00a0% des " + int(maxPerHour) + " tokens qu'un agent produirait en une heure à " + r.speed + " tokens par seconde sans pause");
  }

  function peopleOut(r) {
    var used = r.tiers.slice(1);
    var h = figure("Tokens de sortie générés par les personnes par jour", tokens(r.human));
    h += '<p class="viz-l">Personnes, par catégorie</p>' + stack(r.tiers.map(function (t) {
      return { cls: TIER_CLS[t.key], frac: t.share / 100 };
    }));
    h += '<p class="viz-l">Tokens, par catégorie</p>' + stack(used.map(function (t) {
      return { cls: TIER_CLS[t.key], frac: r.human > 0 ? t.tokens / r.human : 0 };
    }));
    h += '<div class="scroll"><table class="mini"><thead><tr><th scope="col">Catégorie</th><th scope="col">Personnes</th><th scope="col">Tokens par jour</th></tr></thead><tbody>';
    r.tiers.forEach(function (t) {
      h += '<tr><th scope="row"><span class="sw ' + TIER_CLS[t.key] + '" aria-hidden="true"></span>' + esc(TIER_LABELS[t.key] || t.label) + "</th>" +
        "<td>" + plain(t.share) + "\u00a0%</td>" +
        "<td>" + (t.key === "none" ? "0" : tokens(t.tokens) + " (" + pct(r.human > 0 ? t.tokens / r.human : 0) + ")") + "</td></tr>";
    });
    return h + "</tbody></table></div>";
  }

  function agentsOut(r) {
    return '<div class="figs">' + figure("Agents autonomes", sig3(r.agents)) +
      figure("Leurs tokens de sortie par jour", tokens(r.alwaysOn)) + "</div>";
  }

  function dayOut(a, b) {
    var max = Math.max(a.total, b.total);
    function col(label, r) {
      return '<div class="col"><h3 class="col-h">' + label + "</h3>" +
        '<div class="figs">' +
        figure("Tokens de sortie par jour ouvré", tokens(r.total), sig3(r.perEmployed) + " par personne active") +
        figure("Débit de pointe en tokens", rate(r.rate), sig3(r.sessions) + " chats et agents en même temps") +
        "</div></div>";
    }
    function row(label, r) {
      var w = max > 0 ? r.total / max : 0;
      return '<div class="bar-row"><span class="bar-l">' + label + '</span><span class="bar-t" aria-hidden="true">' +
        '<span class="stack in" style="width:' + (w * 100).toFixed(3) + '%">' +
        ["chat", "agent", "power"].map(function (k, i) {
          return '<span class="seg t-' + k + '" style="width:' + (r.total > 0 ? r.tiers[i + 1].tokens / r.total * 100 : 0).toFixed(3) + '%"></span>';
        }).join("") +
        '<span class="seg k-always" style="width:' + (r.total > 0 ? r.alwaysOn / r.total * 100 : 0).toFixed(3) + '%"></span>' +
        '</span></span><span class="bar-v">' + tokens(r.human) + " par les personnes, " + tokens(r.alwaysOn) + " autonomes</span></div>";
    }
    var times = a.total > 0 ? b.total / a.total : 0;
    return '<div class="pair">' + col("Aujourd'hui", a) + col("2030", b) + "</div>" +
      '<div class="bars wide-v">' + row("Aujourd'hui", a) + row("2030", b) + "</div>" +
      '<p class="note"><span class="sw t-chat" aria-hidden="true"></span>Utilisateurs de chat ' +
      '<span class="sw t-agent" aria-hidden="true"></span>Utilisateurs d\'agents ' +
      '<span class="sw t-power" aria-hidden="true"></span>Utilisateurs intensifs d\'agents ' +
      '<span class="sw k-always" aria-hidden="true"></span>Agents autonomes. ' +
      "Le total de 2030 est " + (times < 9.95 ? fixed(times, 1) : int(times)) + " fois celui d'aujourd'hui.</p>";
  }

  // ---- Systems -----------------------------------------------------------

  var MARK = { "measured": "", "estimate": " (estimation)", "below-target": "*", "not-run": "**" };

  function countText(row) { return row.systems ? range(row.systems, int) + MARK[row.kind] : "Non mesuré" + MARK[row.kind]; }
  function unitWord(sys, row) { return (row.systems && row.systems[1] === 1) ? unitSg(sys) : unitPl(sys); }
  function modelTitle(j) {
    var m = M.MODELS[j];
    return ["Grand modèle : ", "Modèle moyen : ", "Petit modèle : "][j] + esc(m.label) + " (" + (MODEL_SIZE[m.key] || m.size) + ")";
  }

  function systemsChart(a, b) {
    var m0 = M.MODELS[0], m1 = M.MODELS[1], m2 = M.MODELS[2];
    var h = '<div class="model-pick-wrap">' +
      '<p class="speed-l" id="model-l">Choisir le modèle</p>' +
      '<div class="model-pick" role="group" aria-labelledby="model-l">' +
      '<button type="button" data-pick-model-btn="2" aria-pressed="' + (ref.model === 2 ? "true" : "false") + '"><span class="sw m-small" aria-hidden="true"></span>Petit : ' + esc(m2.label) + " (" + (MODEL_SIZE[m2.key] || m2.size) + ")</button>" +
      '<button type="button" data-pick-model-btn="1" aria-pressed="' + (ref.model === 1 ? "true" : "false") + '"><span class="sw m-mid" aria-hidden="true"></span>Moyen : ' + esc(m1.label) + " (" + (MODEL_SIZE[m1.key] || m1.size) + ")</button>" +
      '<button type="button" data-pick-model-btn="0" aria-pressed="' + (ref.model === 0 ? "true" : "false") + '"><span class="sw m-large" aria-hidden="true"></span>Grand : ' + esc(m0.label) + " (" + (MODEL_SIZE[m0.key] || m0.size) + ")</button>" +
      "</div></div>";

    var cmpIdx = (b.systems[ref.sys].rows[0].systems && b.systems[ref.sys].rows[1].systems && b.systems[ref.sys].rows[2].systems) ? ref.sys : 0;
    var cs = M.SYSTEMS[cmpIdx];
    var rk = b.systems[cmpIdx].rows[0], rm = b.systems[cmpIdx].rows[1], rf = b.systems[cmpIdx].rows[2];
    if (rk.systems && rm.systems && rf.systems) {
      var ratio = rf.systems[1] > 0 ? rk.systems[1] / rf.systems[1] : 0;
      var multText = ratio >= 10 ? int(ratio) + " fois" : fixed(ratio, 1) + " fois";
      var maxCmp = Math.max(rk.systems[1], rm.systems[1], rf.systems[1]);
      h += '<div class="model-cmp">' +
        '<p class="model-cmp-h"><strong>Pour servir ' + rate(b.rate) + " en 2030 sur " + esc(cs.label) + " :</strong> environ " + multText + " moins de " + unitPl(cs) + " avec le plus petit modèle</p>" +
        bars([
          { label: "DeepSeek V4.1 Flash (16 Md actifs)", value: rf.systems, text: range(rf.systems, int) + " " + unitWord(cs, rf), cls: ref.model === 2 ? "b-ms-hi" : "b-ms-lo" },
          { label: "Muse Spark Open (42 Md actifs)", value: rm.systems, text: range(rm.systems, int) + " " + unitWord(cs, rm), cls: ref.model === 1 ? "b-mm-hi" : "b-mm-lo" },
          { label: "Kimi K3.1 Pro (104 Md actifs)", value: rk.systems, text: range(rk.systems, int) + " " + unitWord(cs, rk), cls: ref.model === 0 ? "b-ml-hi" : "b-ml-lo" }
        ], maxCmp, "model-bars") +
        "</div>";
    }

    var maxTps = 1;
    M.SYSTEMS.forEach(function (sys, i) {
      a.systems[i].rows.forEach(function (r) { if (r.tps) maxTps = Math.max(maxTps, r.tps[1]); });
    });
    var lineUnit = maxTps / 6.75;

    function rowStyle(r) {
      if (!r.tps || r.tps[1] <= lineUnit) return "";
      var full = Math.floor(r.tps[1] / lineUnit);
      var rem = (r.tps[1] - full * lineUnit) / lineUnit * 100;
      var n = full + (rem >= 0.5 ? 1 : 0);
      return n >= 3 ? ' style="min-height:' + (n * 8 - 2) + 'px"' : "";
    }

    function numCell(rows, sel) {
      function one(r, isStrong) {
        var st = rowStyle(r);
        if (!r.systems) return '<span class="num-row is-na"' + st + ">" + countText(r) + "</span>";
        return '<span class="num-row' + (isStrong ? " is-strong" : "") + '"' + st + ">" + countText(r) + "</span>";
      }
      return '<div class="num-stack">' + one(rows[2], sel && ref.model === 2) + one(rows[1], sel && ref.model === 1) + one(rows[0], sel && ref.model === 0) + "</div>";
    }

    function tpsRow(r, j, isStrong) {
      var cls = ["m-large", "m-mid", "m-small"][j];
      if (!r.tps) {
        return '<div class="tps-wrap"><span class="tps-bar" aria-hidden="true"></span><span class="tps-v tps-na">Non mesuré**</span></div>';
      }
      var v = r.tps[1], barHtml, st = rowStyle(r);
      if (v <= lineUnit) {
        var w = Math.min(100, v / lineUnit * 100);
        barHtml = '<span class="tps-bar" aria-hidden="true"><span class="tps-fill ' + cls + '" style="width:' + w.toFixed(2) + '%"></span></span>';
      } else {
        var full = Math.floor(v / lineUnit);
        var rem = (v - full * lineUnit) / lineUnit * 100;
        var subs = "";
        for (var k = 0; k < full; k++) subs += '<span class="tps-sub"><span class="tps-fill ' + cls + '" style="width:100%"></span></span>';
        if (rem >= 0.5) subs += '<span class="tps-sub"><span class="tps-fill ' + cls + '" style="width:' + rem.toFixed(2) + '%"></span></span>';
        barHtml = '<span class="tps-lines" aria-hidden="true">' + subs + "</span>";
      }
      return '<div class="tps-wrap' + (isStrong ? " is-strong" : "") + '"' + st + ">" + barHtml + '<span class="tps-v">' + range(r.tps, int) + " tok/s</span></div>";
    }

    h += '<div class="sys-pick-head">' +
      '<p class="speed-l">Choisir le système (cliquer sur une ligne)</p>' +
      '<span class="sys-legend">' +
      '<span><span class="sw m-small" aria-hidden="true"></span>DeepSeek V4.1 Flash</span>' +
      '<span><span class="sw m-mid" aria-hidden="true"></span>Muse Spark Open</span>' +
      '<span><span class="sw m-large" aria-hidden="true"></span>Kimi K3.1 Pro</span>' +
      "</span></div>" +
      '<div class="scroll"><table class="chart"><colgroup>' +
      '<col class="c-sys"><col class="c-gpu"><col class="c-yr"><col class="c-t"><col class="c-f"><col class="c-tps">' +
      '</colgroup><thead><tr><th scope="col" rowspan="2">Système</th><th scope="col" rowspan="2">GPU</th><th scope="col" rowspan="2">Année</th>' +
      '<th scope="colgroup" colspan="2" class="grp-h">Systèmes requis pour le débit de pointe</th>' +
      '<th scope="col" rowspan="2" class="tps-h">Débit par GPU</th></tr>' +
      '<tr><th scope="col">Aujourd\'hui</th><th scope="col">2030</th></tr></thead><tbody>';

    M.SYSTEMS.forEach(function (sys, i) {
      var rowsA = a.systems[i].rows, rowsB = b.systems[i].rows;
      var ra = rowsA[ref.model], rb = rowsB[ref.model];
      var sel = i === ref.sys;
      var canPick = !!(ra.systems && rb.systems);
      var cls = (ra.kind === "measured" ? "" : "flagged") + (sel ? " is-ref" : "") + (canPick ? " pickable" : "");
      var yr = sys.year || ({ vr: 2026, gb300: 2025, gb200: 2024, b300: 2025, b200: 2024, mi355x: 2025, h200: 2024 })[sys.key] || "";
      var pickAttr = canPick ? ' data-pick-sys="' + i + '" data-pick-model="' + ref.model + '"' : "";
      h += "<tr" + (cls.trim() ? ' class="' + cls.trim() + '"' : "") + pickAttr + '><th scope="row">' + esc(sys.label) + " (" + unitPl(sys) + ")</th>" +
        '<td class="gpu">' + sys.gpus + '</td><td class="n">' + yr + '</td><td>' + numCell(rowsA, sel) + '</td><td>' + numCell(rowsB, sel) + "</td>" +
        '<td class="tps-c"><div class="tps-stack">' +
        tpsRow(rowsA[2], 2, sel && ref.model === 2) +
        tpsRow(rowsA[1], 1, sel && ref.model === 1) +
        tpsRow(rowsA[0], 0, sel && ref.model === 0) +
        "</div></td></tr>";
    });
    return h + "</tbody></table></div>";
  }

  // A table with one row per system and model. cols: [{title, f(row)}].
  // The columns are grouped under "Aujourd'hui" and "2030" so that every number
  // says which scenario it belongs to. markRef highlights the selected row.
  function fullTable(a, b, cols, markRef) {
    var n = cols.length;
    var h = '<div class="scroll"><table class="full"><thead><tr><th scope="col" rowspan="2">Système</th><th scope="col" rowspan="2">Sortie</th>' +
      '<th scope="colgroup" colspan="' + n + '" class="g-today">Aujourd\'hui</th>' +
      '<th scope="colgroup" colspan="' + n + '" class="g-future">2030</th></tr><tr>';
    [0, 1].forEach(function () {
      cols.forEach(function (c, k) { h += '<th scope="col"' + (k === 0 ? ' class="g-first"' : "") + ">" + c.title + "</th>"; });
    });
    h += "</tr></thead>";
    [2, 1, 0].forEach(function (j) {
      h += '<tbody><tr class="grp"><th colspan="' + (2 + n * 2) + '" scope="colgroup">' + modelTitle(j) + "</th></tr>";
      M.SYSTEMS.forEach(function (sys, i) {
        var ra = a.systems[i].rows[j], rb = b.systems[i].rows[j];
        var sel = markRef && i === ref.sys && j === ref.model;
        var cls = (ra.kind === "measured" ? "" : "flagged") + (sel ? " is-ref" : "");
        var yr = sys.year || ({ vr: 2026, gb300: 2025, gb200: 2024, b300: 2025, b200: 2024, mi355x: 2025, h200: 2024 })[sys.key] || "";
        h += "<tr" + (cls.trim() ? ' class="' + cls.trim() + '"' : "") + '><th scope="row">' + esc(sys.label) + " (" + unitPl(sys) + ")" + MARK[ra.kind] +
          (sel ? ' <span class="tag">sélectionné</span>' : "") + '</th><td class="n">' + yr + "</td>";
        [ra, rb].forEach(function (r) {
          cols.forEach(function (c, k) { h += "<td" + (k === 0 ? ' class="g-first"' : "") + ">" + c.f(r) + "</td>"; });
        });
        h += "</tr>";
      });
      h += "</tbody>";
    });
    return h + "</table></div>";
  }
  var COL_SYSTEMS = { title: "Systèmes", f: function (r) { return r.systems ? range(r.systems, int) : "Non mesuré"; } };

  function refRow(r) { return r.systems[ref.sys].rows[ref.model]; }
  function refName() {
    var sys = M.SYSTEMS[ref.sys];
    return "les " + unitPl(sys) + " " + esc(sys.label) + " servant " + esc(M.MODELS[ref.model].label);
  }

  function summaryHtml(a, b) {
    var sys = M.SYSTEMS[ref.sys];
    function row(label, r) {
      var rr = refRow(r);
      return '<div class="sum-row"><span class="sum-k">' + label + "</span>" +
        "<span><b>" + tokens(r.total) + '</b> <span class="lg">tokens par jour</span><span class="sm">tokens/jour</span></span>' +
        "<span><b>" + sig3(r.sessions) + '</b> <span class="lg">chats et agents à la fois</span><span class="sm">sessions</span></span>' +
        "<span><b>" + countText(rr) + "</b> " + unitWord(sys, rr) + "</span></div>";
    }
    return row("Aujourd'hui", a) + row("2030", b) +
      '<div class="sum-ref">' + esc(sys.label) + ", " + esc(M.MODELS[ref.model].label) + "</div>";
  }

  // ---- Power and cost for the reference ----------------------------------

  function ctxPair(row) { return [M.context(row.totalMW[0]), M.context(row.totalMW[1])]; }
  function ctxRange(pair, key, f) { return range([pair[0][key], pair[1][key]], f); }

  function powerOut(a, b) {
    var S = M.SWISS;
    var ra = refRow(a), rb = refRow(b);
    if (!ra.totalMW || !rb.totalMW) {
      return '<p class="ref-line">Pour ' + refName() + ' (<a href="#machines">modifier à l\'étape 4</a>) : non mesuré sur InferenceX, aucune estimation de puissance ni d\'énergie n\'est donc affichée.</p>';
    }
    var ca = ctxPair(ra), cb = ctxPair(rb);
    var mark = MARK[ra.kind];
    function col(label, r, c) {
      return '<div class="col"><h3 class="col-h">' + label + "</h3>" + '<div class="figs">' +
        figure("Puissance, avec surcoût", range(r.totalMW, mw) + " MW" + mark) +
        figure("Énergie par an", ctxRange(c, "twhYear", twh) + " TWh" + mark, ctxRange(c, "ofFinalConsumption", pct) + " de l'électricité suisse") +
        "</div></div>";
    }
    var h = '<p class="ref-line">Pour <strong>' + refName() + '</strong> (<a href="#machines">modifier à l\'étape 4</a>) :</p>' +
      '<div class="pair">' + col("Aujourd'hui", ra, ca) + col("2030", rb, cb) + "</div>";

    var eMax = Math.max(cb[1].twhYear, ca[1].twhYear, S.leibstadtTWh);
    h += '<div class="charts"><p class="viz-l">Puissance et énergie annuelle (à pleine puissance 24/7)</p>' + bars([
      { label: "Ce scénario, aujourd'hui", value: [ca[0].twhYear, ca[1].twhYear], text: range(ra.totalMW, mw) + " MW, " + ctxRange(ca, "twhYear", twh) + " TWh/an", cls: "b-today" },
      { label: "Ce scénario, 2030", value: [cb[0].twhYear, cb[1].twhYear], text: range(rb.totalMW, mw) + " MW, " + ctxRange(cb, "twhYear", twh) + " TWh/an", cls: "b-future" },
      { label: "Tous les centres de données suisses, 2024" + cite("dc"), value: S.dataCentresTWh, text: twh(S.dataCentresTWh) + " TWh/an", cls: "b-fix" },
      { label: "Ville de Zurich, 2024" + cite("zurich"), value: S.zurichTWh, text: "environ " + twh(S.zurichTWh) + " TWh/an", cls: "b-fix" },
      { label: "Un réacteur nucléaire de Beznau" + cite("bfe"), value: S.beznauUnitTWh, text: int(S.beznauUnitMW) + " MW, " + twh(S.beznauUnitTWh) + " TWh/an", cls: "b-fix" },
      { label: "Tous les chemins de fer suisses, 2025" + cite("bfe"), value: S.railwaysTWh, text: twh(S.railwaysTWh) + " TWh/an", cls: "b-fix" },
      { label: "Centrale nucléaire de Leibstadt" + cite("bfe"), value: S.leibstadtTWh, text: int(S.leibstadtMW) + " MW, " + twh(S.leibstadtTWh) + " TWh/an", cls: "b-fix" }
    ], eMax, "pow-bars") + "</div>";
    return h;
  }

  // ---- Fixed facts -------------------------------------------------------

  function tputText(t) {
    if (t.kind === "estimate") return int(t.tps[0]) + " à " + int(t.tps[1]) + " (notre estimation, non mesuré)";
    if (t.kind === "below-target") return t.tps[0] + "* (mesuré à " + t.at + " tok/s par utilisateur)";
    if (t.kind === "not-run" || !t.tps) return "Non mesuré**";
    return (t.tps[0] >= 10 ? int(t.tps[0]) : commas(t.tps[0])) + (t.at !== speed ? " (mesuré à " + t.at + " tok/s par utilisateur)" : "");
  }

  function factsHtml() {
    function powerCell(s) {
      var used = commas(s.powerKw) + " kW", txt = powerTextFr(s.powerText);
      return txt === used ? used : used + " (" + txt + ")";
    }
    var h = '<div class="scroll"><table class="facts"><thead><tr><th scope="col">Système</th><th scope="col">Accélérateurs</th><th scope="col">Puissance utilisée (fourchette)</th><th scope="col">Fourchette de prix par système</th>' +
      '<th scope="col">DeepSeek V4.1 Flash, tok/s de sortie par puce</th><th scope="col">Muse Spark Open, tok/s de sortie par puce</th><th scope="col">Kimi K3.1 Pro, tok/s de sortie par puce</th></tr></thead><tbody>';
    M.SYSTEMS.forEach(function (s) {
      h += '<tr><th scope="row">' + esc(s.label) + " (" + unitSg(s) + ")</th><td>" + s.gpus + "</td><td>" + powerCell(s) + "</td><td>" +
        unitCost(s.costM[0]) + " à " + unitCost(s.costM[1]) + "</td><td>" + tputText(M.tputAt(s, "flash", speed)) + "</td><td>" + tputText(M.tputAt(s, "muse", speed)) + "</td><td>" + tputText(M.tputAt(s, "kimi", speed)) + "</td></tr>";
    });
    return h + "</tbody></table></div>";
  }

  // Compact 3-panel Today vs 2030 comparison plot for the conclusion (monthly
  // tokens, combined power + annual electricity, and hardware cost) with Swiss
  // references, following the selected system and model.
  function conclusionChartHtml(a, b) {
    var S = M.SWISS;
    var sys = M.SYSTEMS[ref.sys], mod = M.MODELS[ref.model];
    var ra = refRow(a), rb = refRow(b);
    if (!ra.totalMW || !rb.totalMW) {
      return '<p class="note">Les ' + unitPl(sys) + " " + esc(sys.label) + " servant " + esc(mod.label) + " n'ont pas été mesurés sur InferenceX, aucun graphique n'est donc affiché.</p>";
    }
    var ca = ctxPair(ra), cb = ctxPair(rb);
    var tMax = Math.max(a.monthDemand, b.monthDemand, S.swissSpeechMonthTokens, S.allBooksTokens);
    var eMax = Math.max(ca[1].twhYear, cb[1].twhYear, S.zurichTWh, S.beznauUnitTWh);
    var hMax = Math.max(ra.hardware[1], rb.hardware[1], S.gotthardUSD);
    function books(tok) {
      var n = tok / 1e5;
      return n >= 1e9 ? fixed(n / 1e9, 1) + " Md livres" : (n >= 1e6 ? scaled(n / 1e6) + " M livres" : sig3(n) + " livres");
    }
    function speechHours(tok) {
      var h = tok / 12000;
      return h >= 1e9 ? fixed(h / 1e9, 1) + " Md h de parole" : (h >= 1e6 ? scaled(h / 1e6) + " M h de parole" : sig3(h) + " h de parole");
    }
    return '<div class="conclusion-chart">' +
      '<p class="viz-l">Tokens de sortie par mois (demande suisse, en livres et en heures de parole humaine)</p>' +
      bars([
        { label: "Aujourd'hui", value: a.monthDemand, text: tokens(a.monthDemand) + " (" + books(a.monthDemand) + ", " + speechHours(a.monthDemand) + ")", cls: "b-today" },
        { label: "2030", value: b.monthDemand, text: tokens(b.monthDemand) + " (" + books(b.monthDemand) + ", " + speechHours(b.monthDemand) + ")", cls: "b-future" },
        { label: "Toute la parole en Suisse, 1 mois" + cite("speech"), value: S.swissSpeechMonthTokens, text: "environ " + tokens(S.swissSpeechMonthTokens) + " (" + speechHours(S.swissSpeechMonthTokens) + ")", cls: "b-fix" },
        { label: "Tous les livres jamais publiés" + cite("speech"), value: S.allBooksTokens, text: "environ " + tokens(S.allBooksTokens) + " (130 M livres)", cls: "b-fix" }
      ], tMax, "short") +
      '<p class="viz-l">Puissance et électricité annuelle (pleine puissance 24h/24 et 7j/7, avec refroidissement et coût annuel)</p>' +
      bars([
        { label: "Aujourd'hui", value: [ca[0].twhYear, ca[1].twhYear], text: range(ra.totalMW, gw) + ", " + ctxRange(ca, "twhYear", twh) + " TWh (" + range(ra.elecYear, chf) + " / an)", cls: "b-today" },
        { label: "2030", value: [cb[0].twhYear, cb[1].twhYear], text: range(rb.totalMW, gw) + ", " + ctxRange(cb, "twhYear", twh) + " TWh (" + range(rb.elecYear, chf) + " / an)", cls: "b-future" },
        { label: "Ville de Zurich, 2024" + cite("zurich"), value: S.zurichTWh, text: "environ " + twh(S.zurichTWh) + " TWh", cls: "b-fix" },
        { label: "Un réacteur nucléaire de Beznau" + cite("bfe"), value: S.beznauUnitTWh, text: gw(S.beznauUnitMW) + ", " + twh(S.beznauUnitTWh) + " TWh", cls: "b-fix" }
      ], eMax, "short") +
      '<p class="viz-l">Coût d\'achat du matériel, en USD (' + unitPl(sys) + " seuls)</p>" +
      bars([
        { label: "Aujourd'hui", value: ra.hardware, text: range(ra.hardware, usd), cls: "b-today" },
        { label: "2030", value: rb.hardware, text: range(rb.hardware, usd), cls: "b-future" },
        { label: "Tunnel de base du Saint-Gothard" + cite("gotthard"), value: S.gotthardUSD, text: "environ " + usd(S.gotthardUSD) + " (CHF 12,2 Md)", cls: "b-fix" }
      ], hMax, "short") +
      '<p class="note">Les ' + unitPl(sys) + " " + esc(sys.label) + " servant un modèle de la taille de " + esc(mod.label) + " à " + a.speed + ' tokens par seconde par utilisateur (modifier à l\'<a href="#machines">étape 4</a>). Les barres grises sont des valeurs de référence suisses.</p></div>';
  }

  // The practical conclusion: follows the selected system and model from step 4.
  function conclusionHtml(a, b) {
    var sys = M.SYSTEMS[ref.sys], mod = M.MODELS[ref.model];
    var ra = refRow(a), rb = refRow(b);
    var lead;
    if (!ra.totalMW || !rb.totalMW) {
      lead = "<p><strong>Couvrir la demande suisse est à portée de main à l'échelle nationale.</strong> Les " + unitPl(sys) + " " + esc(sys.label) + " servant un modèle de la taille de " + esc(mod.label) +
        ' n\'ont pas été mesurés sur InferenceX ; sélectionnez un autre système ou modèle à l\'<a href="#machines">étape 4</a> pour afficher ici les chiffres de matériel et d\'énergie.</p>';
    } else {
      var cb = ctxPair(rb);
      function units(r) { return "environ " + range(r.systems, sig3) + " " + unitWord(sys, r); }
      function span(pair, f) { var x = f(pair[0]), y = f(pair[1]); return x === y ? "environ " + x : "entre environ " + x + " et " + y; }
      lead = "<p><strong>Couvrir la demande suisse est à portée de main à l'échelle nationale.</strong> Selon ces hypothèses, couvrir la demande suisse de 2030 pour un modèle de la taille de " + esc(mod.label) + " sur des " + unitPl(sys) + " " + esc(sys.label) + " nécessite " +
        units(rb) + " (" + range(rb.totalMW, gw) + " et " + ctxRange(cb, "twhYear", twh) + " TWh par an à pleine puissance), pour un coût de " +
        span(rb.hardware, usd) + " rien que pour le matériel, plus " + range(rb.elecYear, chf) + " par an d'électricité (contre " + units(ra) + " et " + span(ra.hardware, usd) + " aujourd'hui). " +
        "Ce sont des ordres de grandeur importants pour une infrastructure nationale, comparables à un grand projet de transport ou à un réacteur nucléaire, mais bien inférieurs aux centaines de milliards que les hyperscalers mondiaux investissent chaque année.</p>";
    }
    return lead +
      '<ul class="plain">' +
      "<li><strong>L'efficacité fait baisser la courbe, sauf si la demande absorbe les gains.</strong> Avec du matériel de génération précédente, l'échelle nationale paraît décourageante, mais chacune des deux dernières générations de racks a environ doublé les tokens de sortie par kWh (voir l'<a href=\"#appendix\">annexe</a>), un petit modèle demande jusqu'à 40 fois moins de matériel qu'un grand, et des puces d'inférence spécialisées d'entreprises comme Cerebras, Etched, Taalas et Groq/NVIDIA promettent de nouveaux sauts" + cite("asic") + ". En pratique, acheminer le trafic courant vers des modèles plus petits et réserver les modèles de pointe aux tâches difficiles réduit fortement la facture. Le piège est le paradoxe de Jevons : des tokens moins chers et plus rapides encouragent un raisonnement plus lourd et des agents permanents, si bien que la demande peut absorber une grande part de ce que l'efficacité économise.</li>" +
      "<li><strong>Les coûts réels, le renouvellement et le calendrier du réseau restent déterminants.</strong> Contrairement au tunnel de base du Saint-Gothard, le matériel d'IA s'amortit et doit être remplacé tous les 3 à 5 ans. Les prix des racks ci-dessus excluent aussi l'entraînement des modèles" + cite("train") + ", les bâtiments de centres de données, le réseau, le stockage, le personnel et les marges de pointe. L'électricité n'est pas le poste financier le plus lourd, mais ajouter des centaines de mégawatts alors que les deux réacteurs de Beznau (730 MW) s'arrêtent en 2032 et 2033 exige des années de planification énergétique et de réseau.</li>" +
      "<li><strong>La capacité nocturne libre est le pont vers le statut d'exportateur de tokens.</strong> Comme le parc est dimensionné pour la journée de travail suisse, environ " + pct(1 - b.utilisation) + " reste inactif la nuit en 2030 (" + pct(1 - a.utilisation) + " aujourd'hui). Remplir ces heures creuses avec des traitements par lots et des agents en arrière-plan suisses, ou servir des utilisateurs dans d'autres fuseaux horaires, divise le coût unitaire par environ trois et fait passer la Suisse d'<strong>importateur de tokens</strong> vers <strong>exportateur net de tokens</strong>, à condition qu'elle conserve un accès fiable aux puces de pointe et à des modèles compétitifs.</li>" +
      "</ul>";
  }

  // Output tokens per kWh of system power, for the conclusion.
  function efficiencyHtml() {
    function cell(s, key) {
      var t = M.tputAt(s, key, speed);
      if (!t.tps) return "Non mesuré" + MARK[t.kind];
      var v = t.tps.map(function (x) { return x * s.gpus / s.powerKw * 3600; });
      function f(x) { return x >= 1e6 ? fixed(x / 1e6, x >= 1e7 ? 0 : 1) + " millions" : int(Math.round(x / 100) * 100); }
      return (v[0] === v[1] ? f(v[0]) : f(v[0]) + " à " + f(v[1])) + MARK[t.kind];
    }
    var h = '<div class="scroll"><table class="facts eff"><thead><tr><th scope="col">Tokens de sortie par kWh, à ' + speed + ' tokens par seconde par utilisateur</th>' +
      '<th scope="col">Petit modèle (DeepSeek V4.1 Flash)</th><th scope="col">Modèle moyen (Muse Spark Open)</th><th scope="col">Grand modèle (Kimi K3.1 Pro)</th></tr></thead><tbody>';
    M.SYSTEMS.forEach(function (s) {
      h += '<tr><th scope="row">' + esc(s.label) + " (" + unitSg(s) + ")</th><td>" + cell(s, "flash") + "</td><td>" + cell(s, "muse") + "</td><td>" + cell(s, "kimi") + "</td></tr>";
    });
    return h + "</tbody></table></div>" +
      '<p class="note">Système le plus récent en premier. Puissance des systèmes seuls, sans le surcoût énergétique. Marques comme à l\'étape 4 : (estimation) est notre propre estimation, * n\'atteint pas la vitesse, ** n\'a pas été mesuré.</p>';
  }

  // Ballpark all-in price per 1M output tokens for the selected system and model
  // (4-year hardware depreciation, +40% for facility/network/storage/ops,
  // 24/7 electricity at 2030 price, 0.85 CHF/USD, and 30% gross margin).
  function costOut(a, b) {
    var sys = M.SYSTEMS[ref.sys], mod = M.MODELS[ref.model];
    var ra = refRow(a), rb = refRow(b);
    if (!ra.hardware || !rb.hardware) {
      return '<p class="ref-line">Pour ' + refName() + ' (<a href="#machines">modifier à l\'étape 4</a>) : non mesuré sur InferenceX, aucune estimation de coût n\'est donc affichée.</p>';
    }
    var mark = MARK[ra.kind];
    function col(label, r, sc) {
      return '<div class="col"><h3 class="col-h">' + label + '</h3><div class="figs">' +
        figure("Matériel, achat unique", range(r.hardware, usd) + mark, range(r.systems, int) + " " + unitWord(sys, r) + " seuls") +
        figure("Électricité par an", range(r.elecYear, chf) + mark, "à " + fixed(sc.input.price, 2) + " CHF par kWh") +
        "</div></div>";
    }
    var h = '<p class="ref-line">Pour <strong>' + refName() + '</strong> (<a href="#machines">modifier à l\'étape 4</a>) :</p>' +
      '<div class="pair">' + col("Aujourd'hui", ra, a) + col("2030", rb, b) + "</div>";

    var tpsMid = (rb.tps[0] + rb.tps[1]) / 2;
    var tokYearFull = tpsMid * sys.gpus * 8760 * 3600;
    var hwMid = (sys.costM[0] + sys.costM[1]) / 2 * 1e6;
    var hwYr = hwMid / 4;
    var infraOpsYr = hwYr * 0.4;
    var elecYrUSD = sys.powerKw * (1 + b.input.overhead / 100) * 8760 * b.input.price / 0.85;
    var totalYr = hwYr + infraOpsYr + elecYrUSD;
    var beFull = totalYr / (tokYearFull / 1e6);
    var beUtil = b.utilisation > 0 ? beFull / b.utilisation : beFull;
    var priceFull = beFull / 0.7;
    var priceUtil = beUtil / 0.7;
    function p(v) { return "$" + fixed(v, v < 1 ? 2 : (v < 10 ? 2 : 1)); }
    var hwFrac = hwYr / totalYr, opsFrac = infraOpsYr / totalYr, elecFrac = elecYrUSD / totalYr;
    h += '<div class="cost-card">' +
      '<p class="cost-card-h"><strong>Répartition du coût annualisé en 2030</strong> (estimation illustrative du coût complet)</p>' +
      stack([{ cls: "c-hw", frac: hwFrac }, { cls: "c-ops", frac: opsFrac }, { cls: "c-elec", frac: elecFrac }]) +
      '<div class="cost-legend">' +
      '<span><span class="sw c-hw" aria-hidden="true"></span><strong>' + int(hwFrac * 100) + '\u00a0%</strong> matériel (amorti sur 4 ans)</span>' +
      '<span><span class="sw c-ops" aria-hidden="true"></span><strong>' + int(opsFrac * 100) + '\u00a0%</strong> bâtiment, réseau et exploitation</span>' +
      '<span><span class="sw c-elec" aria-hidden="true"></span><strong>' + int(elecFrac * 100) + '\u00a0%</strong> électricité suisse (' + fixed(b.input.price, 2) + ' CHF/kWh)</span>' +
      '</div>' +
      '<p class="cost-tok"><strong>Ordre de grandeur du prix par million de tokens de sortie :</strong> seuil de rentabilité autour de <strong>' + p(beFull) + "</strong> à pleine charge 24/7 et d'environ <strong>" + p(beUtil) + "</strong> à " + pct(b.utilisation) + " d'utilisation (heures de travail suisses uniquement). Avec 30\u00a0% de marge opérateur, le prix de vente se situe entre environ <strong>" + p(priceFull) + " et " + p(priceUtil) + "</strong> par million de tokens de sortie." +
      '<span class="cost-assump">Hypothèses : amortissement du matériel sur 4 ans (prix médian), 40\u00a0% en sus pour la construction du centre de données, le réseau, le stockage et l\'exploitation, électricité 2030 convertie à 0,85 CHF par USD. Inclut les tokens d\'entrée, puisque toutes les puces de prefill sont comptées.</span></p>' +
      "</div>";
    return h;
  }

  // ---- Wiring ------------------------------------------------------------

  function update() {
    var a = M.compute(state.today, speed), b = M.compute(state.future, speed);
    updateDerived("today", a);
    updateDerived("future", b);
    setHtml("people-out-today", peopleOut(a));
    setHtml("people-out-future", peopleOut(b));
    setHtml("agents-out-today", agentsOut(a));
    setHtml("agents-out-future", agentsOut(b));
    setHtml("day-out", dayOut(a, b));
    setHtml("systems", systemsChart(a, b));
    setHtml("speed-box", speedButtons());
    setHtml("system-notes", systemNotes(a));
    setHtml("facts", factsHtml());
    setHtml("efficiency", efficiencyHtml());
    setHtml("conclusion-chart", conclusionChartHtml(a, b));
    setHtml("conclusion-out", conclusionHtml(a, b));
    setHtml("power-out", powerOut(a, b));
    setHtml("power-table", fullTable(a, b, [COL_SYSTEMS,
      { title: "Puissance, avec surcoût", f: function (r) { return r.totalMW ? range(r.totalMW, mw) + " MW" : "Non mesuré"; } },
      { title: "Énergie par an", f: function (r) { return r.totalMW ? ctxRange(ctxPair(r), "twhYear", function (v) { return v > 0 && v < 0.005 ? "<0,01" : twh(v); }) + " TWh" : "Non mesuré"; } }
    ], false));
    setHtml("cost-out", costOut(a, b));
    setHtml("cost-table", fullTable(a, b, [COL_SYSTEMS,
      { title: "Matériel, achat unique", f: function (r) { return r.hardware ? range(r.hardware, usd) : "Non mesuré"; } },
      { title: "Électricité par an", f: function (r) { return r.elecYear ? range(r.elecYear, chf) : "Non mesuré"; } }
    ], false));
    setHtml("summary", summaryHtml(a, b));
    syncResets();
    alignPairs();
  }

  // Keep the two scenario columns aligned row by row: each title, explanation
  // and derived line gets the height of the taller of the pair. Only when the
  // columns are side by side.
  function alignPairs() {
    if (typeof window.matchMedia !== "function") return;
    var wide = window.matchMedia("(min-width: 861px)").matches;
    var sel = ".tier-h, .tier-p, .ctl > label, .derived";
    ["people", "agents", "over", "cost"].forEach(function (k) {
      var A = document.getElementById(k + "-today"), B = document.getElementById(k + "-future");
      if (!A || !B || !A.querySelectorAll || !B.querySelectorAll) return;
      var a = A.querySelectorAll(sel), b = B.querySelectorAll(sel), i, h;
      for (i = 0; i < a.length; i++) a[i].style.minHeight = "";
      for (i = 0; i < b.length; i++) b[i].style.minHeight = "";
      if (A.classList && B.classList) {
        A.classList.toggle("aligned", wide);
        B.classList.toggle("aligned", wide);
      }
      if (!wide || a.length !== b.length) return;
      for (i = 0; i < a.length; i++) {
        h = Math.max(a[i].offsetHeight, b[i].offsetHeight);
        if (h > 0) { a[i].style.minHeight = h + "px"; b[i].style.minHeight = h + "px"; }
      }
    });
  }

  var SHARES = ["shareChat", "shareAgent", "sharePower"];

  function readField(sc, field) {
    return field.indexOf("co-") === 0 ? state[sc].coShare[field.slice(3)] : state[sc][field];
  }
  function defaultField(sc, field) {
    return field.indexOf("co-") === 0 ? DEFAULTS[sc].coShare[field.slice(3)] : DEFAULTS[sc][field];
  }
  function syncResets() {
    if (typeof document.querySelectorAll !== "function") return;
    var btns = document.querySelectorAll("button.ctl-reset"), i, b, sc, f;
    for (i = 0; i < btns.length; i++) {
      b = btns[i];
      sc = b.dataset && b.dataset.scenario;
      f = b.dataset && b.dataset.resetField;
      if (sc && f && state[sc]) {
        b.hidden = Math.abs(readField(sc, f) - defaultField(sc, f)) < 1e-9;
      }
    }
  }
  function twinOf(t) {
    if (!t.id) return null;
    var id = /-r$/.test(t.id) ? t.id.slice(0, -2) : t.id + "-r";
    return document.getElementById(id);
  }

  function pick(value, n) {
    var v = parseInt(value, 10);
    return isFinite(v) && v >= 0 && v < n ? v : 0;
  }

  function onInput(e) {
    var t = e.target;
    if (!t) return;
    if (t.id === "ref-system" || t.id === "ref-model") {
      if (t.id === "ref-system") ref.sys = pick(t.value, M.SYSTEMS.length);
      else ref.model = pick(t.value, M.MODELS.length);
      update();
      return;
    }
    if (!t.dataset || !t.dataset.field) return;
    var sc = t.dataset.scenario, field = t.dataset.field, s = state[sc];
    if (!s) return;
    var v = parseInput(t);
    if (!isFinite(v) || v < 0) v = 0;
    if (SHARES.indexOf(field) >= 0) {
      // The edited share may use at most what the other two leave free.
      var others = 0;
      SHARES.forEach(function (k) { if (k !== field) others += s[k]; });
      v = Math.min(v, Math.max(0, Math.round((100 - others) * 1000) / 1000));
      s[field] = v;
    } else if (field.indexOf("co-") === 0) {
      s.coShare[field.slice(3)] = Math.min(v, 100);
    } else {
      s[field] = v;
      if (field === "overhead") state.future.overhead = v;
    }
    var twin = twinOf(t);
    if (e.type === "change") {
      // On leaving the field, show the value the model actually uses.
      state[sc] = M.sanitise(s);
      if (field === "overhead") state.future.overhead = state[sc].overhead;
      var nv = readField(sc, field);
      t.value = fmtVal(nv, !!(t.dataset && t.dataset.fmt));
      if (twin) twin.value = fmtVal(nv, !!(twin.dataset && twin.dataset.fmt));
    } else if (twin) {
      twin.value = fmtVal(readField(sc, field), !!(twin.dataset && twin.dataset.fmt));
    }
    update();
  }

  function onClick(e) {
    var t = e.target;
    var modelBtn = t && typeof t.closest === "function" ? t.closest("button[data-pick-model-btn]") : (t && t.dataset && t.dataset.pickModelBtn !== undefined ? t : null);
    if (modelBtn) {
      ref.model = pick(modelBtn.dataset.pickModelBtn, M.MODELS.length);
      if (!M.tputAt(M.SYSTEMS[ref.sys], M.MODELS[ref.model].key, speed).tps) ref.sys = 0;
      var rs0 = document.getElementById("ref-system"), rm0 = document.getElementById("ref-model");
      if (rs0) rs0.value = String(ref.sys);
      if (rm0) rm0.value = String(ref.model);
      update();
      return;
    }
    var pickRow = t && typeof t.closest === "function" ? t.closest("tr[data-pick-sys]") : (t && t.dataset && t.dataset.pickSys !== undefined ? t : null);
    if (pickRow) {
      ref.sys = pick(pickRow.dataset.pickSys, M.SYSTEMS.length);
      ref.model = pick(pickRow.dataset.pickModel, M.MODELS.length);
      var rs = document.getElementById("ref-system"), rm = document.getElementById("ref-model");
      if (rs) rs.value = String(ref.sys);
      if (rm) rm.value = String(ref.model);
      update();
      return;
    }
    if (t && t.dataset && t.dataset.speed) {
      speed = Number(t.dataset.speed);
      update();
      return;
    }
    if (t && t.dataset && t.dataset.resetField) {
      var rsc = t.dataset.scenario, rfield = t.dataset.resetField;
      if (state[rsc]) {
        var dv = defaultField(rsc, rfield);
        if (SHARES.indexOf(rfield) >= 0) {
          var oth = 0;
          SHARES.forEach(function (k) { if (k !== rfield) oth += state[rsc][k]; });
          state[rsc][rfield] = Math.min(dv, Math.max(0, Math.round((100 - oth) * 1000) / 1000));
        } else if (rfield.indexOf("co-") === 0) {
          state[rsc].coShare[rfield.slice(3)] = dv;
        } else {
          state[rsc][rfield] = dv;
          if (rfield === "overhead") state.future.overhead = dv;
        }
        state[rsc] = M.sanitise(state[rsc]);
        if (rfield === "overhead") state.future.overhead = state[rsc].overhead;
        var inp = document.getElementById(rsc + "-" + rfield);
        if (inp) {
          var rv = readField(rsc, rfield);
          inp.value = fmtVal(rv, !!(inp.dataset && inp.dataset.fmt));
          var tw = twinOf(inp);
          if (tw) tw.value = fmtVal(rv, !!(tw.dataset && tw.dataset.fmt));
        }
        update();
      }
      return;
    }
    if (!t || !t.dataset || !t.dataset.reset) return;
    SCENARIOS.forEach(function (sc) {
      if (sc.key === t.dataset.scenario) {
        state[sc.key] = sc.defaults();
        renderControls(sc.key);
      }
    });
    update();
  }

  // Hover/focus preview popover for footnote references (<a class="cite" href="#ref-N">).
  function initCitePopover(app) {
    if (typeof document.createElement !== "function" || !document.body) return;
    var pop = document.createElement("div");
    pop.className = "cite-pop";
    pop.setAttribute("role", "tooltip");
    pop.hidden = true;
    var host = document.getElementById("ti-article") || document.body;
    host.appendChild(pop);

    var hideTimer = null;
    var activeCite = null;

    function cancelHide() {
      if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
    }
    function scheduleHide() {
      cancelHide();
      hideTimer = setTimeout(function () {
        pop.hidden = true;
        activeCite = null;
      }, 200);
    }
    function showFor(citeEl) {
      var href = citeEl.getAttribute("href") || "";
      if (href.indexOf("#ref-") !== 0) return;
      var ref = document.getElementById(href.slice(1));
      if (!ref) return;
      cancelHide();
      activeCite = citeEl;
      var num = citeEl.textContent.replace(/[\[\]]/g, "");
      pop.innerHTML = '<div class="cite-pop-h">Référence ' + esc(num) + '</div><div class="cite-pop-b">' + ref.innerHTML + "</div>";
      pop.hidden = false;

      var rect = citeEl.getBoundingClientRect();
      var pw = pop.offsetWidth || 340;
      var ph = pop.offsetHeight || 100;
      var vw = window.innerWidth || 1024;
      var vh = window.innerHeight || 768;
      var pad = 12;
      var left = Math.min(Math.max(pad, rect.left + rect.width / 2 - pw / 2), Math.max(pad, vw - pw - pad));
      var top = rect.top - ph - 8;
      if (top < pad) top = Math.min(vh - ph - pad, rect.bottom + 8);
      pop.style.left = Math.round(left) + "px";
      pop.style.top = Math.round(Math.max(pad, top)) + "px";
    }

    function findCite(node) {
      return node && typeof node.closest === "function" ? node.closest("a.cite") : null;
    }

    app.addEventListener("mouseover", function (e) {
      var c = findCite(e.target);
      if (c) showFor(c);
    });
    app.addEventListener("mouseout", function (e) {
      if (activeCite && findCite(e.target)) scheduleHide();
    });
    app.addEventListener("focusin", function (e) {
      var c = findCite(e.target);
      if (c) showFor(c);
    });
    app.addEventListener("focusout", function (e) {
      if (activeCite && findCite(e.target)) scheduleHide();
    });
    pop.addEventListener("mouseenter", cancelHide);
    pop.addEventListener("mouseleave", scheduleHide);
    pop.addEventListener("focusin", cancelHide);
    pop.addEventListener("focusout", scheduleHide);
    if (typeof window.addEventListener === "function") {
      window.addEventListener("scroll", function () { if (!pop.hidden) pop.hidden = true; }, { passive: true });
      window.addEventListener("keydown", function (e) { if (e.key === "Escape") pop.hidden = true; });
    }
  }

  function init() {
    SCENARIOS.forEach(function (sc) { renderControls(sc.key); });
    setHtml("facts", factsHtml());
    var app = document.getElementById("app");
    app.addEventListener("input", onInput);
    app.addEventListener("change", onInput);
    app.addEventListener("keydown", function (e) {
      var t = e.target;
      if (!t || !t.dataset || !t.dataset.fmt) return;
      if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
      var step = parseFloat(t.dataset.step) || 1;
      var cur = parseInput(t);
      if (!isFinite(cur)) cur = 0;
      var next = Math.max(0, cur + (e.key === "ArrowUp" ? step : -step));
      t.value = fmtVal(next, true);
      e.preventDefault();
      onInput({ target: t, type: "input" });
    });
    app.addEventListener("click", onClick);
    app.addEventListener("toggle", alignPairs, true);
    initCitePopover(app);
    if (typeof window.addEventListener === "function") {
      window.addEventListener("resize", alignPairs);
      window.addEventListener("load", alignPairs);
      window.addEventListener("pageshow", alignPairs);
    }
    update();
    // Align again once layout and fonts have settled, and whenever a column
    // changes size.
    if (typeof window.requestAnimationFrame === "function") window.requestAnimationFrame(alignPairs);
    if (document.fonts && document.fonts.ready && document.fonts.ready.then) document.fonts.ready.then(alignPairs);
    if (typeof window.ResizeObserver === "function") {
      var pending = false;
      var ro = new window.ResizeObserver(function () {
        if (pending) return;
        pending = true;
        window.requestAnimationFrame(function () { pending = false; alignPairs(); });
      });
      ["people", "agents", "over", "cost"].forEach(function (k) {
        var col = document.getElementById(k + "-today");
        if (col && col.parentNode && col.parentNode.parentNode) ro.observe(col.parentNode.parentNode);
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
