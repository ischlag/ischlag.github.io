/* Token importer: logica di pagina (IT). Richiede model.js caricato prima (globale TokenModel). */
(function () {
  "use strict";

  var M = window.TokenModel;
  var SCENARIOS = [
    { key: "today", label: "Oggi", defaults: M.defaultsToday },
    { key: "future", label: "2030", defaults: M.defaults2030 }
  ];
  var state = {};
  var DEFAULTS = {};
  SCENARIOS.forEach(function (sc) { state[sc.key] = sc.defaults(); DEFAULTS[sc.key] = sc.defaults(); });

  // Sistema e modello di riferimento per il riepilogo e i passi su potenza e costi.
  var ref = { sys: 0, model: 0 };

  var TIER_LABELS = {
    none: "Nessun uso significativo",
    chat: "Utenti chat",
    agent: "Utenti agenti",
    power: "Utenti agenti avanzati"
  };

  var CO_LABELS = {
    micro: "Micro (da 1 a 9)",
    small: "Piccole (da 10 a 49)",
    medium: "Medie (da 50 a 249)",
    large: "Grandi (250 e oltre)"
  };

  var CO_SHORT = {
    micro: "Micro (1 a 9)",
    small: "Piccole (10 a 49)",
    medium: "Medie (50 a 249)",
    large: "Grandi (250 e oltre)"
  };

  var MODEL_SIZES = {
    kimi: "2,8 bilioni totali, 104 miliardi attivi",
    muse: "816 miliardi totali, 42 miliardi attivi",
    flash: "552 miliardi totali, 16 miliardi attivi"
  };

  function powerTextIt(t) {
    return String(t)
      .replace(/^about /, "circa ")
      .replace(/ to /g, " - ")
      .replace(/(\d)\.(\d)/g, "$1,$2");
  }

  function unitSing(sys) { return sys.unit === "rack" ? "rack" : "nodo"; }
  function unitPlur(sys) { return sys.unit === "rack" ? "rack" : "nodi"; }
  function unitWord(sys, row) {
    var single = row && row.systems && row.systems[1] === 1;
    return single ? unitSing(sys) : unitPlur(sys);
  }

  // ---- Formattazione numerica --------------------------------------------

  function commas(s) {
    var parts = String(s).split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return parts.join(",");
  }
  function fixed(v, d) { return commas(v.toFixed(d)); }
  function int(v) { return commas(Math.round(v)); }
  // Arrotonda a tre cifre significative, scritto per esteso.
  function sig3(v) {
    if (v === 0) return "0";
    var mag = Math.pow(10, Math.floor(Math.log10(Math.abs(v))) - 2);
    if (mag < 1) return commas(String(Number(v.toPrecision(3))));
    return commas(Math.round(v / mag) * mag);
  }
  function scaled(v) { return v < 99.95 ? fixed(v, 1) : int(v); }

  function tokens(v) {
    if (v >= 1e12) return fixed(v / 1e12, 2) + " bilioni";
    if (v >= 1e9) return scaled(v / 1e9) + " miliardi";
    if (v >= 1e6) return scaled(v / 1e6) + " milioni";
    return sig3(v);
  }
  function people(v) {
    if (v >= 1e6) return fixed(v / 1e6, 2) + " milioni";
    return sig3(v);
  }
  function rate(v) {
    if (v >= 1e9) return fixed(v / 1e9, 2) + " mld tok/s";
    if (v >= 1e6) return fixed(v / 1e6, 2) + " mln tok/s";
    return sig3(v) + " tok/s";
  }
  function money(prefix, v) {
    if (v >= 1e12) return prefix + fixed(v / 1e12, 2) + " bln";
    if (v >= 1e9) return prefix + fixed(v / 1e9, 1) + " mld";
    if (v >= 1e7) return prefix + int(v / 1e6) + " mln";
    if (v >= 1e6) return prefix + fixed(v / 1e6, 1) + " mln";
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
  function twh(v) { return v < 0.995 ? fixed(v, 2) : (v < 9.95 ? fixed(v, 1) : int(v)); }
  function pct(r) {
    var v = r * 100;
    return (v < 0.995 ? fixed(v, 2) : (v < 9.95 ? fixed(v, 1) : int(v))) + "%";
  }
  // Rapporto espresso come "34%" sotto 1 e "1,6 volte" sopra.
  function mult(r) { return r < 0.9995 ? pct(r) : (r < 9.95 ? fixed(r, 1) : int(r)) + " volte"; }
  // Costo di un sistema in milioni di USD: "$5 mln", "$6,5 mln", "$0,40 mln".
  function unitCost(m) { return "$" + (m >= 1 ? String(m).replace(".", ",") : m.toFixed(2).replace(".", ",")) + " mln"; }
  function range(pair, f) {
    var a = f(pair[0]), b = f(pair[1]);
    return a === b ? a : a + " - " + b;
  }
  function plain(v) { return String(Math.round(v * 10) / 10).replace(".", ","); }
  // Valore mostrato nei campi input: usa il punto decimale per <input type="number">.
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

  // ---- Elementi di base --------------------------------------------------

  function setHtml(id, html) {
    var el = document.getElementById(id);
    if (el) el.innerHTML = html;
  }
  function setText(id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function figure(label, value, note) {
    return '<div class="fig"><div class="fig-l">' + label + '</div><div class="fig-v">' + value + "</div>" +
      (note ? '<div class="fig-n">' + note + "</div>" : "") + "</div>";
  }

  function stack(parts) {
    var h = '<div class="stack" aria-hidden="true">';
    parts.forEach(function (p) {
      if (p.frac > 0) h += '<span class="seg ' + p.cls + '" style="width:' + (p.frac * 100).toFixed(3) + '%"></span>';
    });
    return h + "</div>";
  }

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

  // ---- Controlli ---------------------------------------------------------

  function why(sc, key) {
    var e = document.getElementById("why-" + sc + "-" + key);
    var t = e && e.innerHTML;
    if (typeof t !== "string" || !t.trim()) return "";
    return '<details class="why-box"><summary>Perché?</summary><p class="ctl-why">' + t + "</p></details>";
  }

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
        '" step="' + (o.sstep || o.step) + '" value="' + val(value) + '" aria-label="' + esc(label) + ', cursore">';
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
      '" title="Ripristina predefinito (' + defDisp + (o.unit ? " " + o.unit : "") +
      ')" aria-label="Ripristina predefinito (' + defDisp + ')" hidden>&#8634;</button></div></div>';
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
    return '<div class="tier"><h4 class="tier-h">Quante persone rientrano in ciascuna fascia?</h4>' +
      '<p class="tier-p">Imposta la quota di ciascuna fascia. Chi resta fuori non fa un uso significativo.</p>' +
      ctl(sc, "shareChat", "Utenti chat", s.shareChat, { max: 100, step: 0.1, unit: "%", smax: 100, sstep: 0.5, strong: true }) +
      derived(sc, "n-chat") +
      ctl(sc, "shareAgent", "Utenti agenti", s.shareAgent, { max: 100, step: 0.1, unit: "%", smax: 50, sstep: 0.5, strong: true }) +
      derived(sc, "n-agent") +
      ctl(sc, "sharePower", "Utenti agenti avanzati", s.sharePower, { max: 100, step: 0.1, unit: "%", smax: 20, sstep: 0.1, strong: true }) +
      derived(sc, "n-power") +
      derived(sc, "none") + "</div>" +

      '<div class="tier">' + tierHead("t-chat", "Quanto usa l'IA un utente chat?", "Pone domande a un assistente chat e lavora con le sue risposte.") +
      ctl(sc, "chatMinutes", "Tempo di interazione", s.chatMinutes, { step: 1, unit: "min al giorno", smax: 240, sstep: 5 }) +
      ctl(sc, "chatTokHour", "Output del modello per ora di interazione", s.chatTokHour, { step: 500, unit: "token", wide: true }) +
      derived(sc, "chat") + "</div>" +

      '<div class="tier"><h4 class="tier-h">Quanti token produce un agente all\'ora?</h4>' +
      '<p class="tier-p">Un agente in esecuzione per un\'ora, incluse le attese degli strumenti e della persona.</p>' +
      ctl(sc, "agentTokHour", "Token in uscita per ora-agente", s.agentTokHour, { step: 1000, unit: "token", smax: 108000, sstep: 1000, wide: true }) +
      derived(sc, "agent-hour") + "</div>" +

      '<div class="tier">' + tierHead("t-agent", "Quanto usa l'IA un utente agenti?", "Ha un agente IA in esecuzione in background per parte della giornata.") +
      ctl(sc, "agentHours", "Ore al giorno di esecuzione degli agenti", s.agentHours, { max: 24, step: 0.5, unit: "ore al giorno", smax: 12, sstep: 0.5 }) +
      ctl(sc, "agentParallel", "Agenti attivi contemporaneamente, in media", s.agentParallel, { step: 0.1, unit: "agenti", smax: 10, sstep: 0.5 }) +
      derived(sc, "agent") + "</div>" +

      '<div class="tier">' + tierHead("t-power", "Quanto usa l'IA un utente agenti avanzato?", "Per lo più ingegneri del software che dirigono più agenti tutto il giorno.") +
      ctl(sc, "powerHours", "Ore al giorno di esecuzione degli agenti", s.powerHours, { max: 24, step: 0.5, unit: "ore al giorno", smax: 12, sstep: 0.5 }) +
      ctl(sc, "powerParallel", "Agenti attivi contemporaneamente, in media", s.powerParallel, { step: 0.1, unit: "agenti", smax: 10, sstep: 0.5 }) +
      derived(sc, "power") + "</div>" +

      '<p class="reset"><button type="button" data-scenario="' + sc + '" data-reset="1">Ripristina tutti i valori ' +
      (sc === "today" ? "di oggi" : "del 2030") + "</button></p>";
  }

  function agentControls(sc) {
    var s = state[sc];
    return '<div class="tier"><h4 class="tier-h">Quanti agenti autonomi, e quanto lavorano?</h4>' +
      ctl(sc, "agentsPer100", "Agenti autonomi ogni 100 occupati", s.agentsPer100, { step: 0.1, unit: "agenti", smax: 20, sstep: 0.1 }) +
      ctl(sc, "alwaysOnHours", "Ore al giorno in cui un agente autonomo lavora", s.alwaysOnHours, { max: 24, step: 0.5, unit: "ore al giorno", smax: 24, sstep: 0.5 }) +
      derived(sc, "agent-equiv") + "</div>";
  }

  function overheadControls(sc) {
    return '<div class="tier">' +
      ctl(sc, "overhead", "Sovraccarico per raffreddamento ed edificio", state[sc].overhead, { min: 0, max: 200, step: 1, unit: "%", smax: 60, sstep: 1 }) +
      "</div>";
  }

  function costControls(sc) {
    return '<div class="tier">' +
      ctl(sc, "price", "Prezzo dell'elettricità", state[sc].price, { step: 0.01, pre: "CHF", unit: "per kWh", smax: 0.5, sstep: 0.01 }) +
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
    var h = '<p class="speed-l" id="speed-l">Scegliere la velocità obiettivo (token al secondo per utente)</p>' +
      '<div class="speed-pick" role="group" aria-labelledby="speed-l">';
    M.SPEEDS.forEach(function (v) {
      h += '<button type="button" data-speed="' + v + '" aria-pressed="' + (v === speed ? "true" : "false") + '">' + v +
        (v === M.DEFAULT_SPEED ? " (predefinita)" : "") + "</button>";
    });
    return h + "</div>";
  }

  function cite(key) {
    var e = document.getElementById("cite-" + key);
    return e && typeof e.innerHTML === "string" ? e.innerHTML : "";
  }
  function citeVllm() { return cite("vllm"); }

  // Note sotto il grafico dei sistemi, costruite dalle righe effettivamente usate.
  function systemNotes(r) {
    var est = [], fail = [], above = [], notRun = [];
    r.systems.forEach(function (sys) {
      sys.rows.forEach(function (row, j) {
        var name = M.MODELS[j].label + " su " + sys.label.replace(/ (NVL72|8-GPU)$/, "");
        if (row.kind === "estimate") est.push("da " + int(row.tps[0]) + " a " + int(row.tps[1]));
        else if (row.kind === "below-target") fail.push(name + " (punto misurato più veloce: " + row.at + ", con " + commas(row.tps[0]) + " token in uscita al secondo per chip)");
        else if (row.kind === "not-run") notRun.push(name);
        else if (row.at !== r.speed) above.push(name + " a " + row.at);
      });
    });
    function list(a) { return a.length > 1 ? a.slice(0, -1).join(", ") + " e " + a[a.length - 1] : a[0]; }
    var h = "";
    if (est.length) h += "<p><strong>(stima)</strong> InferenceX non ha risultati per DeepSeek V4.1 Flash su Vera Rubin. L'intervallo è una nostra stima " + est[0] +
      " token in uscita al secondo per chip. La ricaviamo da " +
      "una misura vLLM su un rack Vera Rubin, pubblicata il 12 novembre 2026" + citeVllm() + ". La misura conteggia tutti i token. Convertita in token in uscita, dà" +
      " circa 12.400 per chip a 387 token al secondo per utente e circa 18.800 al picco. Tutte le velocità proposte qui sono inferiori a 387, quindi usiamo lo stesso intervallo per tutte.</p>";
    if (fail.length) h += "<p><strong>*</strong> Questi sistemi non raggiungono " + r.speed + " token al secondo per utente in nessun risultato InferenceX: " + list(fail) +
      ". La riga mostra cosa implicherebbe il throughput in quel punto. Il sistema non può servire il modello alla velocità scelta.</p>";
    if (notRun.length) h += "<p><strong>**</strong> Non misurato su InferenceX: " + list(notRun) + ". Non viene mostrato alcun dato.</p>";
    if (above.length) h += "<p>Per alcuni sistemi, InferenceX non ha risultati lenti quanto " + r.speed + " token al secondo per utente. Usiamo quindi il risultato più lento esistente: " + list(above) +
      ". Tutti gli altri valori sono interpolati tra i due risultati InferenceX adiacenti.</p>";
    else h += "<p>Tutti i valori sono interpolati tra i due risultati InferenceX adiacenti.</p>";
    return h;
  }

  function refSelects() {
    var h = '<div class="ref-pick"><div class="ctl"><label for="ref-system">Sistema</label><select id="ref-system">';
    M.SYSTEMS.forEach(function (s, i) {
      h += '<option value="' + i + '"' + (i === ref.sys ? " selected" : "") + ">" + esc(s.label) + " (" + unitSing(s) + ")</option>";
    });
    h += '</select></div><div class="ctl"><label for="ref-model">Modello eseguito</label><select id="ref-model">';
    [2, 1, 0].forEach(function (i) {
      var m = M.MODELS[i];
      h += '<option value="' + i + '"' + (i === ref.model ? " selected" : "") + ">" + esc(m.label) +
        [" (grande, 104B attivi)", " (medio, 42B attivi)", " (piccolo, 16B attivi)"][i] + "</option>";
    });
    return h + '</select></div><p class="ref-note">Il confronto qui sotto e la conclusione dipendono da questa selezione.</p></div>';
  }

  // ---- Output dei passi --------------------------------------------------

  var TIER_CLS = { none: "t-none", chat: "t-chat", agent: "t-agent", power: "t-power" };

  function updateDerived(sc, r) {
    var t = r.tiers;
    setText(sc + "-d-none", "Nessun uso significativo: il restante " + plain(t[0].share) + "%, " + people(t[0].people) + " persone.");
    ["chat", "agent", "power"].forEach(function (k, i) {
      var x = t[i + 1];
      setText(sc + "-d-n-" + k, people(x.people) + " persone");
      var inp = r.input, how;
      if (k === "chat") {
        how = plain(inp.chatMinutes) + " minuti × " + int(inp.chatTokHour) + " token all'ora";
      } else {
        var hrs = k === "agent" ? inp.agentHours : inp.powerHours, par = k === "agent" ? inp.agentParallel : inp.powerParallel;
        how = plain(hrs) + " ore × " + plain(par) + (par === 1 ? " agente × " : " agenti × ") + int(inp.agentTokHour) + " token per ora-agente";
      }
      setText(sc + "-d-" + k, how + " = " + sig3(x.perPerson) + " token in uscita al giorno per persona");
    });
    setText(sc + "-d-agent-equiv", plain(r.input.alwaysOnHours) + " ore × " + int(r.input.agentTokHour) + " token per ora-agente = " + sig3(r.input.tokensPerAgent) + " token in uscita al giorno per agente");
    var maxPerHour = r.speed * 3600;
    setText(sc + "-d-agent-hour", plain(r.agentHourTokens / maxPerHour * 100) + "% dei " + int(maxPerHour) + " token che un agente produrrebbe in un'ora a " + r.speed + " token al secondo senza pause");
  }

  function peopleOut(r) {
    var used = r.tiers.slice(1);
    var h = figure("Token in uscita al giorno generati da persone", tokens(r.human));
    h += '<p class="viz-l">Persone, per fascia</p>' + stack(r.tiers.map(function (t) {
      return { cls: TIER_CLS[t.key], frac: t.share / 100 };
    }));
    h += '<p class="viz-l">Token, per fascia</p>' + stack(used.map(function (t) {
      return { cls: TIER_CLS[t.key], frac: r.human > 0 ? t.tokens / r.human : 0 };
    }));
    h += '<div class="scroll"><table class="mini"><thead><tr><th scope="col">Fascia</th><th scope="col">Persone</th><th scope="col">Token al giorno</th></tr></thead><tbody>';
    r.tiers.forEach(function (t) {
      h += '<tr><th scope="row"><span class="sw ' + TIER_CLS[t.key] + '" aria-hidden="true"></span>' + esc(TIER_LABELS[t.key] || t.label) + "</th>" +
        "<td>" + plain(t.share) + "%</td>" +
        "<td>" + (t.key === "none" ? "0" : tokens(t.tokens) + " (" + pct(r.human > 0 ? t.tokens / r.human : 0) + ")") + "</td></tr>";
    });
    return h + "</tbody></table></div>";
  }

  function agentsOut(r) {
    return '<div class="figs">' + figure("Agenti autonomi", sig3(r.agents)) +
      figure("Loro token in uscita al giorno", tokens(r.alwaysOn)) + "</div>";
  }

  function dayOut(a, b) {
    var max = Math.max(a.total, b.total);
    function col(label, r) {
      return '<div class="col"><h3 class="col-h">' + label + "</h3>" +
        '<div class="figs">' +
        figure("Token in uscita per giorno lavorativo", tokens(r.total), sig3(r.perEmployed) + " per persona occupata") +
        figure("Tasso di picco di token", rate(r.rate), sig3(r.sessions) + " chat e agenti contemporaneamente") +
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
        '</span></span><span class="bar-v">' + tokens(r.human) + " da persone, " + tokens(r.alwaysOn) + " autonomi</span></div>";
    }
    var times = a.total > 0 ? b.total / a.total : 0;
    return '<div class="pair">' + col("Oggi", a) + col("2030", b) + "</div>" +
      '<div class="bars wide-v">' + row("Oggi", a) + row("2030", b) + "</div>" +
      '<p class="note"><span class="sw t-chat" aria-hidden="true"></span>Utenti chat ' +
      '<span class="sw t-agent" aria-hidden="true"></span>Utenti agenti ' +
      '<span class="sw t-power" aria-hidden="true"></span>Utenti agenti avanzati ' +
      '<span class="sw k-always" aria-hidden="true"></span>Agenti autonomi. ' +
      "Il totale del 2030 è " + (times < 9.95 ? fixed(times, 1) : int(times)) + " volte quello di oggi.</p>";
  }

  // ---- Sistemi -----------------------------------------------------------

  var MARK = { "measured": "", "estimate": " (stima)", "below-target": "*", "not-run": "**" };

  function countText(row) { return row.systems ? range(row.systems, int) + MARK[row.kind] : "Non misurato" + MARK[row.kind]; }
  function modelTitle(j) {
    var m = M.MODELS[j];
    return ["Modello grande: ", "Modello medio: ", "Modello piccolo: "][j] + esc(m.label) + " (" + (MODEL_SIZES[m.key] || m.size) + ")";
  }

  function systemsChart(a, b) {
    var m0 = M.MODELS[0], m1 = M.MODELS[1], m2 = M.MODELS[2];
    var h = '<div class="model-pick-wrap">' +
      '<p class="speed-l" id="model-l">Scegliere il modello</p>' +
      '<div class="model-pick" role="group" aria-labelledby="model-l">' +
      '<button type="button" data-pick-model-btn="2" aria-pressed="' + (ref.model === 2 ? "true" : "false") + '"><span class="sw m-small" aria-hidden="true"></span>Piccolo: ' + esc(m2.label) + " (" + (MODEL_SIZES[m2.key] || m2.size) + ")</button>" +
      '<button type="button" data-pick-model-btn="1" aria-pressed="' + (ref.model === 1 ? "true" : "false") + '"><span class="sw m-mid" aria-hidden="true"></span>Medio: ' + esc(m1.label) + " (" + (MODEL_SIZES[m1.key] || m1.size) + ")</button>" +
      '<button type="button" data-pick-model-btn="0" aria-pressed="' + (ref.model === 0 ? "true" : "false") + '"><span class="sw m-large" aria-hidden="true"></span>Grande: ' + esc(m0.label) + " (" + (MODEL_SIZES[m0.key] || m0.size) + ")</button>" +
      "</div></div>";

    var cmpIdx = (b.systems[ref.sys].rows[0].systems && b.systems[ref.sys].rows[1].systems && b.systems[ref.sys].rows[2].systems) ? ref.sys : 0;
    var cs = M.SYSTEMS[cmpIdx];
    var rk = b.systems[cmpIdx].rows[0], rm = b.systems[cmpIdx].rows[1], rf = b.systems[cmpIdx].rows[2];
    if (rk.systems && rm.systems && rf.systems) {
      var ratio = rf.systems[1] > 0 ? rk.systems[1] / rf.systems[1] : 0;
      var multText = ratio >= 10 ? int(ratio) + " volte" : fixed(ratio, 1) + " volte";
      var maxCmp = Math.max(rk.systems[1], rm.systems[1], rf.systems[1]);
      h += '<div class="model-cmp">' +
        '<p class="model-cmp-h"><strong>Per servire ' + rate(b.rate) + " nel 2030 su " + esc(cs.label) + ":</strong> circa " + multText + " meno " + unitPlur(cs) + " con il modello più piccolo</p>" +
        bars([
          { label: "DeepSeek V4.1 Flash (16B attivi)", value: rf.systems, text: range(rf.systems, int) + " " + unitWord(cs, rf), cls: ref.model === 2 ? "b-ms-hi" : "b-ms-lo" },
          { label: "Muse Spark Open (42B attivi)", value: rm.systems, text: range(rm.systems, int) + " " + unitWord(cs, rm), cls: ref.model === 1 ? "b-mm-hi" : "b-mm-lo" },
          { label: "Kimi K3.1 Pro (104B attivi)", value: rk.systems, text: range(rk.systems, int) + " " + unitWord(cs, rk), cls: ref.model === 0 ? "b-ml-hi" : "b-ml-lo" }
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
        return '<div class="tps-wrap"><span class="tps-bar" aria-hidden="true"></span><span class="tps-v tps-na">Non misurato**</span></div>';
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
      '<p class="speed-l">Scegliere il sistema (fare clic su una riga)</p>' +
      '<span class="sys-legend">' +
      '<span><span class="sw m-small" aria-hidden="true"></span>DeepSeek V4.1 Flash</span>' +
      '<span><span class="sw m-mid" aria-hidden="true"></span>Muse Spark Open</span>' +
      '<span><span class="sw m-large" aria-hidden="true"></span>Kimi K3.1 Pro</span>' +
      "</span></div>" +
      '<div class="scroll"><table class="chart"><colgroup>' +
      '<col class="c-sys"><col class="c-gpu"><col class="c-yr"><col class="c-t"><col class="c-f"><col class="c-tps">' +
      '</colgroup><thead><tr><th scope="col" rowspan="2">Sistema</th><th scope="col" rowspan="2">GPU</th><th scope="col" rowspan="2">Anno</th>' +
      '<th scope="colgroup" colspan="2" class="grp-h">Sistemi necessari per il picco di token</th>' +
      '<th scope="col" rowspan="2" class="tps-h">Throughput per GPU</th></tr>' +
      '<tr><th scope="col">Oggi</th><th scope="col">2030</th></tr></thead><tbody>';

    M.SYSTEMS.forEach(function (sys, i) {
      var rowsA = a.systems[i].rows, rowsB = b.systems[i].rows;
      var ra = rowsA[ref.model], rb = rowsB[ref.model];
      var sel = i === ref.sys;
      var canPick = !!(ra.systems && rb.systems);
      var cls = (ra.kind === "measured" ? "" : "flagged") + (sel ? " is-ref" : "") + (canPick ? " pickable" : "");
      var yr = sys.year || ({ vr: 2026, gb300: 2025, gb200: 2024, b300: 2025, b200: 2024, mi355x: 2025, h200: 2024 })[sys.key] || "";
      var pickAttr = canPick ? ' data-pick-sys="' + i + '" data-pick-model="' + ref.model + '"' : "";
      h += "<tr" + (cls.trim() ? ' class="' + cls.trim() + '"' : "") + pickAttr + '><th scope="row">' + esc(sys.label) + " (" + unitPlur(sys) + ")</th>" +
        '<td class="gpu">' + sys.gpus + '</td><td class="n">' + yr + '</td><td>' + numCell(rowsA, sel) + '</td><td>' + numCell(rowsB, sel) + "</td>" +
        '<td class="tps-c"><div class="tps-stack">' +
        tpsRow(rowsA[2], 2, sel && ref.model === 2) +
        tpsRow(rowsA[1], 1, sel && ref.model === 1) +
        tpsRow(rowsA[0], 0, sel && ref.model === 0) +
        "</div></td></tr>";
    });
    return h + "</tbody></table></div>";
  }

  function fullTable(a, b, cols, markRef) {
    var n = cols.length;
    var h = '<div class="scroll"><table class="full"><thead><tr><th scope="col" rowspan="2">Sistema</th><th scope="col" rowspan="2">Uscita</th>' +
      '<th scope="colgroup" colspan="' + n + '" class="g-today">Oggi</th>' +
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
        h += "<tr" + (cls.trim() ? ' class="' + cls.trim() + '"' : "") + '><th scope="row">' + esc(sys.label) + " (" + unitPlur(sys) + ")" + MARK[ra.kind] +
          (sel ? ' <span class="tag">selezionato</span>' : "") + '</th><td class="n">' + yr + "</td>";
        [ra, rb].forEach(function (r) {
          cols.forEach(function (c, k) { h += "<td" + (k === 0 ? ' class="g-first"' : "") + ">" + c.f(r) + "</td>"; });
        });
        h += "</tr>";
      });
      h += "</tbody>";
    });
    return h + "</table></div>";
  }
  var COL_SYSTEMS = { title: "Sistemi", f: function (r) { return r.systems ? range(r.systems, int) : "Non misurato"; } };

  function refRow(r) { return r.systems[ref.sys].rows[ref.model]; }
  function refName() {
    var sys = M.SYSTEMS[ref.sys];
    return unitPlur(sys) + " " + esc(sys.label) + " con " + esc(M.MODELS[ref.model].label);
  }

  function summaryHtml(a, b) {
    var sys = M.SYSTEMS[ref.sys];
    function row(label, r) {
      var rr = refRow(r);
      return '<div class="sum-row"><span class="sum-k">' + label + "</span>" +
        "<span><b>" + tokens(r.total) + '</b> <span class="lg">token al giorno</span><span class="sm">token/giorno</span></span>' +
        "<span><b>" + sig3(r.sessions) + '</b> <span class="lg">chat e agenti contemporanei</span><span class="sm">sessioni</span></span>' +
        "<span><b>" + countText(rr) + "</b> " + unitWord(sys, rr) + "</span></div>";
    }
    return row("Oggi", a) + row("2030", b) +
      '<div class="sum-ref">' + esc(sys.label) + ", " + esc(M.MODELS[ref.model].label) + "</div>";
  }

  // ---- Potenza e costi per il riferimento --------------------------------

  function ctxPair(row) { return [M.context(row.totalMW[0]), M.context(row.totalMW[1])]; }
  function ctxRange(pair, key, f) { return range([pair[0][key], pair[1][key]], f); }

  function powerOut(a, b) {
    var S = M.SWISS;
    var ra = refRow(a), rb = refRow(b);
    if (!ra.totalMW || !rb.totalMW) {
      return '<p class="ref-line">Per ' + refName() + ' (<a href="#machines">modificabile nel passo 4</a>): non misurato su InferenceX, quindi non viene mostrata alcuna stima di potenza o energia.</p>';
    }
    var ca = ctxPair(ra), cb = ctxPair(rb);
    var mark = MARK[ra.kind];
    function col(label, r, c) {
      return '<div class="col"><h3 class="col-h">' + label + "</h3>" + '<div class="figs">' +
        figure("Potenza, con sovraccarico", range(r.totalMW, mw) + " MW" + mark) +
        figure("Energia all'anno", ctxRange(c, "twhYear", twh) + " TWh" + mark, ctxRange(c, "ofFinalConsumption", pct) + " dell'elettricità svizzera") +
        "</div></div>";
    }
    var h = '<p class="ref-line">Per <strong>' + refName() + '</strong> (<a href="#machines">modificabile nel passo 4</a>):</p>' +
      '<div class="pair">' + col("Oggi", ra, ca) + col("2030", rb, cb) + "</div>";

    var eMax = Math.max(cb[1].twhYear, ca[1].twhYear, S.leibstadtTWh);
    h += '<div class="charts"><p class="viz-l">Potenza ed energia annuale (a piena potenza 24/7)</p>' + bars([
      { label: "Questo scenario, oggi", value: [ca[0].twhYear, ca[1].twhYear], text: range(ra.totalMW, mw) + " MW, " + ctxRange(ca, "twhYear", twh) + " TWh/anno", cls: "b-today" },
      { label: "Questo scenario, 2030", value: [cb[0].twhYear, cb[1].twhYear], text: range(rb.totalMW, mw) + " MW, " + ctxRange(cb, "twhYear", twh) + " TWh/anno", cls: "b-future" },
      { label: "Tutti i centri di calcolo svizzeri, 2024" + cite("dc"), value: S.dataCentresTWh, text: twh(S.dataCentresTWh) + " TWh/anno", cls: "b-fix" },
      { label: "Città di Zurigo, 2024" + cite("zurich"), value: S.zurichTWh, text: "circa " + twh(S.zurichTWh) + " TWh/anno", cls: "b-fix" },
      { label: "Un blocco nucleare di Beznau" + cite("bfe"), value: S.beznauUnitTWh, text: int(S.beznauUnitMW) + " MW, " + twh(S.beznauUnitTWh) + " TWh/anno", cls: "b-fix" },
      { label: "Tutte le ferrovie svizzere, 2025" + cite("bfe"), value: S.railwaysTWh, text: twh(S.railwaysTWh) + " TWh/anno", cls: "b-fix" },
      { label: "Centrale nucleare di Leibstadt" + cite("bfe"), value: S.leibstadtTWh, text: int(S.leibstadtMW) + " MW, " + twh(S.leibstadtTWh) + " TWh/anno", cls: "b-fix" }
    ], eMax, "pow-bars") + "</div>";
    return h;
  }

  // ---- Dati fissi --------------------------------------------------------

  function tputText(t) {
    if (t.kind === "estimate") return "da " + int(t.tps[0]) + " a " + int(t.tps[1]) + " (nostra stima, non misurato)";
    if (t.kind === "below-target") return commas(t.tps[0]) + "* (misurato a " + t.at + " tok/s per utente)";
    if (t.kind === "not-run" || !t.tps) return "Non misurato**";
    return (t.tps[0] >= 10 ? int(t.tps[0]) : commas(t.tps[0])) + (t.at !== speed ? " (misurato a " + t.at + " tok/s per utente)" : "");
  }

  function factsHtml() {
    function powerCell(s) {
      var used = commas(s.powerKw) + " kW", txt = powerTextIt(s.powerText);
      return txt === used ? used : used + " (" + txt + ")";
    }
    var h = '<div class="scroll"><table class="facts"><thead><tr><th scope="col">Sistema</th><th scope="col">Acceleratori</th><th scope="col">Potenza usata (intervallo)</th><th scope="col">Fascia di prezzo per sistema</th>' +
      '<th scope="col">DeepSeek V4.1 Flash, tok/s in uscita per chip</th><th scope="col">Muse Spark Open, tok/s in uscita per chip</th><th scope="col">Kimi K3.1 Pro, tok/s in uscita per chip</th></tr></thead><tbody>';
    M.SYSTEMS.forEach(function (s) {
      h += '<tr><th scope="row">' + esc(s.label) + " (" + unitSing(s) + ")</th><td>" + s.gpus + "</td><td>" + powerCell(s) + "</td><td>" +
        unitCost(s.costM[0]) + " - " + unitCost(s.costM[1]) + "</td><td>" + tputText(M.tputAt(s, "flash", speed)) + "</td><td>" + tputText(M.tputAt(s, "muse", speed)) + "</td><td>" + tputText(M.tputAt(s, "kimi", speed)) + "</td></tr>";
    });
    return h + "</tbody></table></div>";
  }

  // Grafico compatto a 3 pannelli Oggi vs 2030 per la conclusione.
  function conclusionChartHtml(a, b) {
    var S = M.SWISS;
    var sys = M.SYSTEMS[ref.sys], mod = M.MODELS[ref.model];
    var ra = refRow(a), rb = refRow(b);
    if (!ra.totalMW || !rb.totalMW) {
      return '<p class="note">I ' + unitPlur(sys) + " " + esc(sys.label) + " con " + esc(mod.label) + " non sono stati misurati su InferenceX, quindi non viene mostrato alcun grafico.</p>";
    }
    var ca = ctxPair(ra), cb = ctxPair(rb);
    var tMax = Math.max(a.monthDemand, b.monthDemand, S.swissSpeechMonthTokens, S.allBooksTokens);
    var eMax = Math.max(ca[1].twhYear, cb[1].twhYear, S.zurichTWh, S.beznauUnitTWh);
    var hMax = Math.max(ra.hardware[1], rb.hardware[1], S.gotthardUSD);
    function books(tok) {
      var n = tok / 1e5;
      return n >= 1e9 ? fixed(n / 1e9, 1) + " mld di libri" : (n >= 1e6 ? scaled(n / 1e6) + " mln di libri" : sig3(n) + " libri");
    }
    function speechHours(tok) {
      var h = tok / 12000;
      return h >= 1e9 ? fixed(h / 1e9, 1) + " mld di ore di parlato" : (h >= 1e6 ? scaled(h / 1e6) + " mln di ore di parlato" : sig3(h) + " ore di parlato");
    }
    return '<div class="conclusion-chart">' +
      '<p class="viz-l">Token in uscita al mese (domanda svizzera, in libri e ore di parlato umano)</p>' +
      bars([
        { label: "Oggi", value: a.monthDemand, text: tokens(a.monthDemand) + " (" + books(a.monthDemand) + ", " + speechHours(a.monthDemand) + ")", cls: "b-today" },
        { label: "2030", value: b.monthDemand, text: tokens(b.monthDemand) + " (" + books(b.monthDemand) + ", " + speechHours(b.monthDemand) + ")", cls: "b-future" },
        { label: "Tutto il parlato svizzero, 1 mese" + cite("speech"), value: S.swissSpeechMonthTokens, text: "circa " + tokens(S.swissSpeechMonthTokens) + " (" + speechHours(S.swissSpeechMonthTokens) + ")", cls: "b-fix" },
        { label: "Tutti i libri mai pubblicati" + cite("speech"), value: S.allBooksTokens, text: "circa " + tokens(S.allBooksTokens) + " (130 mln di libri)", cls: "b-fix" }
      ], tMax, "short") +
      '<p class="viz-l">Potenza ed elettricità annua (24/7 a piena potenza, con raffreddamento e costo annuo)</p>' +
      bars([
        { label: "Oggi", value: [ca[0].twhYear, ca[1].twhYear], text: range(ra.totalMW, gw) + ", " + ctxRange(ca, "twhYear", twh) + " TWh (" + range(ra.elecYear, chf) + " / anno)", cls: "b-today" },
        { label: "2030", value: [cb[0].twhYear, cb[1].twhYear], text: range(rb.totalMW, gw) + ", " + ctxRange(cb, "twhYear", twh) + " TWh (" + range(rb.elecYear, chf) + " / anno)", cls: "b-future" },
        { label: "Città di Zurigo, 2024" + cite("zurich"), value: S.zurichTWh, text: "circa " + twh(S.zurichTWh) + " TWh", cls: "b-fix" },
        { label: "Un blocco nucleare di Beznau" + cite("bfe"), value: S.beznauUnitTWh, text: gw(S.beznauUnitMW) + ", " + twh(S.beznauUnitTWh) + " TWh", cls: "b-fix" }
      ], eMax, "short") +
      '<p class="viz-l">Costo d\'acquisto dell\'hardware, in USD (solo ' + unitPlur(sys) + ")</p>" +
      bars([
        { label: "Oggi", value: ra.hardware, text: range(ra.hardware, usd), cls: "b-today" },
        { label: "2030", value: rb.hardware, text: range(rb.hardware, usd), cls: "b-future" },
        { label: "Galleria di base del San Gottardo" + cite("gotthard"), value: S.gotthardUSD, text: "circa " + usd(S.gotthardUSD) + " (CHF 12,2 mld)", cls: "b-fix" }
      ], hMax, "short") +
      '<p class="note">' + unitPlur(sys) + " " + esc(sys.label) + " con un modello delle dimensioni di " + esc(mod.label) + " a " + a.speed + ' token al secondo per utente (modificabile nel <a href="#machines">passo 4</a>). Le barre grigie sono valori di riferimento svizzeri.</p></div>';
  }

  // Conclusione pratica: segue il sistema e il modello selezionati nel passo 4.
  function conclusionHtml(a, b) {
    var sys = M.SYSTEMS[ref.sys], mod = M.MODELS[ref.model];
    var ra = refRow(a), rb = refRow(b);
    var lead;
    if (!ra.totalMW || !rb.totalMW) {
      lead = "<p><strong>Coprire la domanda svizzera è alla portata su scala nazionale.</strong> I " + unitPlur(sys) + " " + esc(sys.label) + " con un modello delle dimensioni di " + esc(mod.label) +
        ' non sono stati misurati su InferenceX; seleziona un altro sistema o modello nel <a href="#machines">passo 4</a> per vedere qui le cifre aggiornate di hardware ed energia.</p>';
    } else {
      var cb = ctxPair(rb);
      function units(r) { return "circa " + range(r.systems, sig3) + " " + unitWord(sys, r); }
      function span(pair, f) { var x = f(pair[0]), y = f(pair[1]); return x === y ? "circa " + x : "tra circa " + x + " e " + y; }
      lead = "<p><strong>Coprire la domanda svizzera è alla portata su scala nazionale.</strong> Secondo queste ipotesi, soddisfare la domanda svizzera del 2030 per un modello delle dimensioni di " + esc(mod.label) + " su " + unitPlur(sys) + " " + esc(sys.label) + " richiede " +
        units(rb) + " (" + range(rb.totalMW, gw) + " e " + ctxRange(cb, "twhYear", twh) + " TWh all'anno a piena potenza), con un costo di " +
        span(rb.hardware, usd) + " per il solo hardware più " + range(rb.elecYear, chf) + " all'anno di elettricità (contro " + units(ra) + " e " + span(ra.hardware, usd) + " oggi). " +
        "Sono cifre significative per un'infrastruttura nazionale, paragonabili a una grande opera di trasporto o a un blocco nucleare, ma ben inferiori alle centinaia di miliardi che gli hyperscaler globali investono ogni anno.</p>";
    }
    return lead +
      '<ul class="plain">' +
      "<li><strong>L'efficienza piega la curva verso il basso, a meno che la domanda non assorba i guadagni.</strong> Con hardware della generazione precedente la scala nazionale appare scoraggiante, ma ciascuna delle ultime due generazioni di rack ha circa raddoppiato i token in uscita per kWh (vedi l'<a href=\"#appendix\">appendice</a>), un modello piccolo richiede fino a 40 volte meno hardware di uno grande, e chip specializzati per l'inferenza di aziende come Cerebras, Etched, Taalas e Groq/NVIDIA promettono ulteriori salti" + cite("asic") + ". In pratica, instradare il traffico ordinario verso modelli più piccoli e riservare quelli di frontiera ai compiti più difficili riduce nettamente la spesa. Il rovescio della medaglia è il paradosso di Jevons: token più economici e veloci stimolano ragionamenti più pesanti e agenti sempre attivi, quindi la domanda può crescere fino ad assorbire gran parte dei risparmi di efficienza.</li>" +
      "<li><strong>Costi reali, cicli di sostituzione e tempi della rete contano ancora.</strong> A differenza della galleria di base del San Gottardo, l'hardware IA si deprezza e va sostituito ogni 3-5 anni. I prezzi dei rack sopra escludono inoltre l'addestramento dei modelli" + cite("train") + ", gli edifici dei centri di calcolo, la rete, l'archiviazione, il personale e il margine per i picchi. L'elettricità non è la voce finanziaria maggiore, ma aggiungere centinaia di megawatt mentre i due blocchi di Beznau (730 MW) chiudono nel 2032 e nel 2033 richiede anni di pianificazione energetica e di rete.</li>" +
      "<li><strong>La capacità libera notturna è il ponte per diventare esportatore di token.</strong> Poiché il parco è dimensionato sulla giornata lavorativa svizzera, circa il " + pct(1 - b.utilisation) + " resta inutilizzato di notte nel 2030 (" + pct(1 - a.utilisation) + " oggi). Riempire quelle ore non di punta con lavori batch e agenti in background svizzeri, oppure servendo utenti in altri fusi orari, riduce di circa tre volte il costo unitario per token e sposta la Svizzera da <strong>importatore di token</strong> verso <strong>esportatore netto di token</strong>, a condizione di mantenere un accesso affidabile ai chip di frontiera e a modelli competitivi.</li>" +
      "</ul>";
  }

  // Token in uscita per kWh di potenza di sistema, per l'appendice.
  function efficiencyHtml() {
    function cell(s, key) {
      var t = M.tputAt(s, key, speed);
      if (!t.tps) return "Non misurato" + MARK[t.kind];
      var v = t.tps.map(function (x) { return x * s.gpus / s.powerKw * 3600; });
      function f(x) { return x >= 1e6 ? fixed(x / 1e6, x >= 1e7 ? 0 : 1) + " milioni" : int(Math.round(x / 100) * 100); }
      return (v[0] === v[1] ? f(v[0]) : f(v[0]) + " - " + f(v[1])) + MARK[t.kind];
    }
    var h = '<div class="scroll"><table class="facts eff"><thead><tr><th scope="col">Token in uscita per kWh, a ' + speed + ' token al secondo per utente</th>' +
      '<th scope="col">Modello piccolo (DeepSeek V4.1 Flash)</th><th scope="col">Modello medio (Muse Spark Open)</th><th scope="col">Modello grande (Kimi K3.1 Pro)</th></tr></thead><tbody>';
    M.SYSTEMS.forEach(function (s) {
      h += '<tr><th scope="row">' + esc(s.label) + " (" + unitSing(s) + ")</th><td>" + cell(s, "flash") + "</td><td>" + cell(s, "muse") + "</td><td>" + cell(s, "kimi") + "</td></tr>";
    });
    return h + "</tbody></table></div>" +
      '<p class="note">Sistema più recente per primo. Solo potenza dei sistemi, senza sovraccarico. Simboli come nel passo 4: (stima) è una nostra stima, * non raggiunge la velocità, ** non è stato misurato.</p>';
  }

  // Prezzo indicativo tutto incluso per 1 milione di token in uscita per il sistema e modello selezionati.
  function costOut(a, b) {
    var sys = M.SYSTEMS[ref.sys], mod = M.MODELS[ref.model];
    var ra = refRow(a), rb = refRow(b);
    if (!ra.hardware || !rb.hardware) {
      return '<p class="ref-line">Per ' + refName() + ' (<a href="#machines">modificabile nel passo 4</a>): non misurato su InferenceX, quindi non viene mostrata alcuna stima di costo.</p>';
    }
    var mark = MARK[ra.kind];
    function col(label, r, sc) {
      return '<div class="col"><h3 class="col-h">' + label + '</h3><div class="figs">' +
        figure("Hardware, acquisto unico", range(r.hardware, usd) + mark, "solo " + range(r.systems, int) + " " + unitWord(sys, r)) +
        figure("Elettricità all'anno", range(r.elecYear, chf) + mark, "a CHF " + fixed(sc.input.price, 2) + " per kWh") +
        "</div></div>";
    }
    var h = '<p class="ref-line">Per <strong>' + refName() + '</strong> (<a href="#machines">modificabile nel passo 4</a>):</p>' +
      '<div class="pair">' + col("Oggi", ra, a) + col("2030", rb, b) + "</div>";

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
      '<p class="cost-card-h"><strong>Ripartizione del costo annualizzato 2030</strong> (stima illustrativa del costo completo)</p>' +
      stack([{ cls: "c-hw", frac: hwFrac }, { cls: "c-ops", frac: opsFrac }, { cls: "c-elec", frac: elecFrac }]) +
      '<div class="cost-legend">' +
      '<span><span class="sw c-hw" aria-hidden="true"></span><strong>' + int(hwFrac * 100) + '%</strong> hardware (ammortamento 4 anni)</span>' +
      '<span><span class="sw c-ops" aria-hidden="true"></span><strong>' + int(opsFrac * 100) + '%</strong> edificio, rete e gestione</span>' +
      '<span><span class="sw c-elec" aria-hidden="true"></span><strong>' + int(elecFrac * 100) + '%</strong> elettricità svizzera (CHF ' + fixed(b.input.price, 2) + '/kWh)</span>' +
      '</div>' +
      '<p class="cost-tok"><strong>Prezzo indicativo per 1 milione di token in uscita:</strong> costo di pareggio circa <strong>' + p(beFull) + "</strong> con utilizzo pieno 24/7 e circa <strong>" + p(beUtil) + "</strong> con utilizzo del " + pct(b.utilisation) + " (solo orario lavorativo svizzero). Aggiungendo un margine d'esercizio del 30%, il prezzo di vendita è di circa <strong>" + p(priceFull) + " - " + p(priceUtil) + "</strong> per 1 milione di token in uscita." +
      '<span class="cost-assump">Ipotesi: ammortamento hardware su 4 anni (prezzo medio), 40% aggiuntivo per costruzione del centro di calcolo, rete, archiviazione e gestione, elettricità 2030 convertita a CHF 0,85 per USD. Copre anche i token in ingresso, poiché tutti i chip di prefill sono conteggiati.</span></p>' +
      "</div>";
    return h;
  }

  // ---- Collegamenti ------------------------------------------------------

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
      { title: "Potenza, con sovraccarico", f: function (r) { return r.totalMW ? range(r.totalMW, mw) + " MW" : "Non misurato"; } },
      { title: "Energia all'anno", f: function (r) { return r.totalMW ? ctxRange(ctxPair(r), "twhYear", function (v) { return v > 0 && v < 0.005 ? "<0,01" : twh(v); }) + " TWh" : "Non misurato"; } }
    ], false));
    setHtml("cost-out", costOut(a, b));
    setHtml("cost-table", fullTable(a, b, [COL_SYSTEMS,
      { title: "Hardware, acquisto unico", f: function (r) { return r.hardware ? range(r.hardware, usd) : "Non misurato"; } },
      { title: "Elettricità all'anno", f: function (r) { return r.elecYear ? range(r.elecYear, chf) : "Non misurato"; } }
    ], false));
    setHtml("summary", summaryHtml(a, b));
    syncResets();
    alignPairs();
  }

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

  // Popover di anteprima al passaggio del mouse / focus per i riferimenti (<a class="cite" href="#ref-N">).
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
      pop.innerHTML = '<div class="cite-pop-h">Riferimento ' + esc(num) + '</div><div class="cite-pop-b">' + ref.innerHTML + "</div>";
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
