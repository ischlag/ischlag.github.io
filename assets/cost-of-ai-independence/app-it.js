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
    kimi: "2,8 bilioni di parametri",
    flash: "552 miliardi di parametri"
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
    var h = '<div class="ctl' + (o.strong ? " ctl-strong" : "") + '"><label for="' + id + '">' + label + "</label>" +
      why(sc, field) + '<div class="ctl-in">';
    if (o.smax !== undefined) {
      h += '<input type="range" id="' + id + '-r"' + common + ' min="' + (o.smin || 0) + '" max="' + o.smax +
        '" step="' + (o.sstep || o.step) + '" value="' + val(value) + '" aria-label="' + esc(label) + ', cursore">';
    }
    h += '<span class="num">' + (o.pre ? '<span class="unit">' + o.pre + "</span>" : "") +
      '<input type="number" inputmode="decimal" id="' + id + '"' + common +
      ' min="' + (o.min || 0) + '"' + (o.max !== undefined ? ' max="' + o.max + '"' : "") +
      ' step="' + o.step + '" value="' + val(value) + '"' + (o.wide ? ' class="wide"' : "") + ">" +
      (o.unit ? '<span class="unit">' + o.unit + "</span>" : "") + "</span>" +
      '<button type="button" class="ctl-reset" data-scenario="' + sc + '" data-reset-field="' + field +
      '" title="Ripristina predefinito (' + val(defaultField(sc, field)) + (o.unit ? " " + o.unit : "") +
      ')" aria-label="Ripristina predefinito (' + val(defaultField(sc, field)) + ')" hidden>&#8634;</button></div></div>';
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
    var h = '<div class="tier"><h4 class="tier-h">Quota di aziende che usano agenti sempre attivi</h4>' + why(sc, "coShare");
    M.SIZE_CLASSES.forEach(function (c) {
      h += ctl(sc, "co-" + c.key, esc(CO_LABELS[c.key]) + " addetti", s.coShare[c.key], { max: 100, step: 1, unit: "%", smax: 100, sstep: 1 }) +
        derived(sc, "co-" + c.key);
    });
    h += "</div>";
    h += '<div class="tier"><h4 class="tier-h">Quanti agenti sempre attivi e quanto lavorano?</h4>' +
      ctl(sc, "agentsPer100", "Agenti sempre attivi ogni 100 dipendenti", s.agentsPer100, { step: 1, unit: "agenti", smax: 100, sstep: 1 }) +
      '<p class="derived">Almeno un agente per ogni azienda che li utilizza.</p>' +
      ctl(sc, "alwaysOnHours", "Ore al giorno in cui lavora un agente sempre attivo", s.alwaysOnHours, { max: 24, step: 0.5, unit: "ore al giorno", smax: 24, sstep: 0.5 }) +
      derived(sc, "agent-equiv") + "</div>";
    return h;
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
    var h = '<p class="speed-l" id="speed-l">Velocità per ogni chat o agente, in token in uscita al secondo</p>' +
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
    M.MODELS.forEach(function (m, i) {
      h += '<option value="' + i + '"' + (i === ref.model ? " selected" : "") + ">" + esc(m.label) +
        (i === 0 ? " (grande)" : " (medio)") + "</option>";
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
    r.classes.forEach(function (c) {
      var per = plain(c.perCompany);
      setText(sc + "-d-co-" + c.key, int(c.companiesRunning) + " su " + int(c.companies) + " aziende, " +
        per + (per === "1" ? " agente" : " agenti") + " ciascuna in media: " + int(c.agents) + " agenti");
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

  function agentsOut(r, max) {
    return '<div class="figs">' + figure("Agenti sempre attivi", sig3(r.agents)) +
      figure("Loro token in uscita al giorno", tokens(r.alwaysOn)) + "</div>" +
      '<p class="note">Su tutti i 5,41 milioni di occupati, ciò corrisponde a ' + fixed(r.agents / M.EMPLOYED * 100, 1) + " agenti sempre attivi ogni 100 occupati (solo imprese dell'economia di mercato; settore pubblico escluso).</p>" +
      '<p class="viz-l">Agenti, per dimensione aziendale</p>' +
      bars(r.classes.map(function (c) {
        return { label: esc(CO_SHORT[c.key] || c.label), value: c.agents, text: int(c.agents), cls: "b-always" };
      }), max);
  }

  function dayOut(a, b) {
    var max = Math.max(a.total, b.total);
    function col(label, r) {
      return '<div class="col"><h3 class="col-h">' + label + "</h3>" +
        '<div class="figs">' + figure("Token in uscita per giorno lavorativo", tokens(r.total)) +
        figure("Token in uscita al mese", tokens(r.monthDemand), "circa 21,7 giorni lavorativi + 30 giorni sempre attivi") +
        figure("Per persona occupata, al giorno", sig3(r.perEmployed)) + "</div></div>";
    }
    function row(label, r) {
      var w = max > 0 ? r.total / max : 0;
      return '<div class="bar-row"><span class="bar-l">' + label + '</span><span class="bar-t" aria-hidden="true">' +
        '<span class="stack in" style="width:' + (w * 100).toFixed(3) + '%">' +
        ["chat", "agent", "power"].map(function (k, i) {
          return '<span class="seg t-' + k + '" style="width:' + (r.total > 0 ? r.tiers[i + 1].tokens / r.total * 100 : 0).toFixed(3) + '%"></span>';
        }).join("") +
        '<span class="seg k-always" style="width:' + (r.total > 0 ? r.alwaysOn / r.total * 100 : 0).toFixed(3) + '%"></span>' +
        '</span></span><span class="bar-v">' + tokens(r.human) + " da persone, " + tokens(r.alwaysOn) + " sempre attivi</span></div>";
    }
    var times = a.total > 0 ? b.total / a.total : 0;
    return '<div class="pair">' + col("Oggi", a) + col("2030", b) + "</div>" +
      '<div class="bars wide-v">' + row("Oggi", a) + row("2030", b) + "</div>" +
      '<p class="note"><span class="sw t-chat" aria-hidden="true"></span>Utenti chat ' +
      '<span class="sw t-agent" aria-hidden="true"></span>Utenti agenti ' +
      '<span class="sw t-power" aria-hidden="true"></span>Utenti agenti avanzati ' +
      '<span class="sw k-always" aria-hidden="true"></span>Agenti sempre attivi. ' +
      "Il totale del 2030 è " + (times < 9.95 ? fixed(times, 1) : int(times)) + " volte quello di oggi.</p>";
  }

  function busyOut(r) {
    var per = r.agentHourTokens / 3600;
    var parts = [
      { cls: "t-chat", label: "Utenti chat", v: r.humanRate - (r.running.agent + r.running.power) * per },
      { cls: "t-agent", label: "Utenti agenti", v: r.running.agent * per },
      { cls: "t-power", label: "Utenti agenti avanzati", v: r.running.power * per },
      { cls: "k-always", label: "Agenti sempre attivi", v: r.alwaysOnRate }
    ];
    parts.forEach(function (p) { p.frac = r.rate > 0 ? Math.max(0, p.v) / r.rate : 0; });
    return '<div class="figs">' + figure("Chat e agenti attivi contemporaneamente", sig3(r.sessions)) +
      figure("Tasso di picco di token", rate(r.rate)) +
      figure("Utilizzo medio della capacità", pct(r.utilisation)) + "</div>" +
      '<p class="note">Attivi contemporaneamente durante la giornata lavorativa: ' + sig3(r.running.chat) + " chat, " +
      sig3(r.running.agent + r.running.power) + " agenti di utenti agenti e utenti agenti avanzati, e " +
      sig3(r.running.alwaysOn) + " agenti sempre attivi.</p>" +
      '<p class="viz-l">Da dove proviene il tasso di picco</p>' +
      stack(parts) +
      '<p class="note">' + parts.map(function (p) {
        return '<span class="sw ' + p.cls + '" aria-hidden="true"></span>' + p.label + " " + pct(p.frac);
      }).join(" ") + "</p>";
  }

  // ---- Sistemi -----------------------------------------------------------

  var MARK = { "measured": "", "estimate": " (stima)", "below-target": "*", "not-run": "**" };

  function countText(row) { return row.systems ? range(row.systems, int) + MARK[row.kind] : "Non misurato" + MARK[row.kind]; }
  function modelTitle(j) {
    var m = M.MODELS[j];
    return (j === 0 ? "Modello grande: " : "Modello medio: ") + esc(m.label) + " (" + (MODEL_SIZES[m.key] || m.size) + ")";
  }

  function systemsChart(a, b) {
    var top = 10;
    a.systems.concat(b.systems).forEach(function (s) {
      s.rows.forEach(function (r) { if (r.systems) top = Math.max(top, r.systems[1]); });
    });
    var maxExp = Math.max(1, Math.ceil(Math.log10(top) - 1e-9));
    function pos(v) { return (Math.log10(Math.max(1, v)) / maxExp * 100).toFixed(2); }
    var grid = "", axis = "";
    var every = maxExp > 4 ? 2 : 1;
    for (var e = 0; e <= maxExp; e++) {
      var p = (e / maxExp * 100).toFixed(2);
      grid += '<span class="tick" style="left:' + p + '%"></span>';
      if (e % every === 0) {
        var lab = e < 3 ? String(Math.pow(10, e)) : (e < 6 ? Math.pow(10, e - 3) + "k" : (e < 9 ? Math.pow(10, e - 6) + "M" : Math.pow(10, e - 9) + "Mld"));
        axis += '<span class="tick-l" style="left:' + p + '%">' + lab + "</span>";
      }
    }
    var h = '<div class="scroll"><table class="chart"><thead><tr><th scope="col">Sistema</th><th scope="col">Uscita</th><th scope="col">Sistemi necessari, oggi</th><th scope="col">Sistemi necessari, 2030</th>' +
      '<th scope="col" class="axis-h"><span class="axis-t">Numero di sistemi necessari (ogni linea della griglia è dieci volte la precedente)</span><span class="axis" aria-hidden="true">' + axis + "</span></th></tr></thead>";
    M.MODELS.forEach(function (m, j) {
      h += '<tbody><tr class="grp"><th colspan="5" scope="colgroup">' + modelTitle(j) + "</th></tr>";
      M.SYSTEMS.forEach(function (sys, i) {
        var ra = a.systems[i].rows[j], rb = b.systems[i].rows[j];
        var cls = ra.kind === "measured" ? "" : "flagged";
        var trk = grid;
        if (ra.systems && rb.systems) {
          var lo = Math.min(ra.systems[0], rb.systems[0]), hi = Math.max(ra.systems[1], rb.systems[1]);
          function mark(r, c) {
            var out = "";
            if (r.systems[0] !== r.systems[1]) {
              out += '<span class="rng ' + c + '" style="left:' + pos(r.systems[0]) + "%;width:" +
                (pos(r.systems[1]) - pos(r.systems[0])).toFixed(2) + '%"></span>';
            }
            return out + '<span class="dot ' + c + '" style="left:' + pos(r.systems[1]) + '%"></span>';
          }
          trk += '<span class="link" style="left:' + pos(lo) + "%;width:" + (pos(hi) - pos(lo)).toFixed(2) + '%"></span>' +
            mark(ra, "d-today") + mark(rb, "d-future");
        }
        var yr = sys.year || ({ vr: 2026, gb300: 2025, gb200: 2024, b300: 2025, b200: 2024, mi355x: 2025, h200: 2024, h100: 2022 })[sys.key] || "";
        h += "<tr" + (cls.trim() ? ' class="' + cls.trim() + '"' : "") + '><th scope="row">' + esc(sys.label) + " (" + unitPlur(sys) + ")</th>" +
          '<td class="n">' + yr + '</td><td class="n">' + countText(ra) + '</td><td class="n">' + countText(rb) + "</td>" +
          '<td class="trk-c"><div class="trk" aria-hidden="true">' + trk + "</div></td></tr>";
      });
      h += "</tbody>";
    });
    return h + "</table></div>" +
      '<p class="note"><span class="dot-k d-today" aria-hidden="true"></span>Oggi. ' +
      '<span class="dot-k d-future" aria-hidden="true"></span>2030. ' +
      "Il grafico mostra gli stessi numeri delle due colonne a sinistra: 1 è un sistema, 10k è diecimila e 1M è un milione.</p>";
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
    M.MODELS.forEach(function (m, j) {
      h += '<tbody><tr class="grp"><th colspan="' + (2 + n * 2) + '" scope="colgroup">' + modelTitle(j) + "</th></tr>";
      M.SYSTEMS.forEach(function (sys, i) {
        var ra = a.systems[i].rows[j], rb = b.systems[i].rows[j];
        var sel = markRef && i === ref.sys && j === ref.model;
        var cls = (ra.kind === "measured" ? "" : "flagged") + (sel ? " is-ref" : "");
        var yr = sys.year || ({ vr: 2026, gb300: 2025, gb200: 2024, b300: 2025, b200: 2024, mi355x: 2025, h200: 2024, h100: 2022 })[sys.key] || "";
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
      return '<p class="ref-line">Per ' + refName() + ": non misurato su InferenceX, quindi non viene mostrata alcuna stima di potenza o energia.</p>";
    }
    var ca = ctxPair(ra), cb = ctxPair(rb);
    var mark = MARK[ra.kind];
    function col(label, r, c) {
      return '<div class="col"><h3 class="col-h">' + label + "</h3>" + '<div class="figs">' +
        figure("Potenza, con sovraccarico", range(r.totalMW, mw) + " MW" + mark) +
        figure("Energia all'anno", ctxRange(c, "twhYear", twh) + " TWh" + mark, range(r.energyMWh, mwh) + " MWh al giorno") +
        "</div></div>";
    }
    var h = '<p class="ref-line">Per ' + refName() + ":</p>" +
      '<div class="pair">' + col("Oggi", ra, ca) + col("2030", rb, cb) + "</div>";

    var rows = [
      ["Quota del consumo finale di elettricità in Svizzera (58,0 TWh, 2025)" + cite("bfe"), "ofFinalConsumption", pct],
      ["Rispetto a tutti i centri di calcolo svizzeri (2,1 TWh, 2024)" + cite("dc"), "ofDataCentres", mult],
      ["Rispetto alla città di Zurigo (circa 2,7 TWh, 2024)" + cite("zurich"), "ofZurich", mult],
      ["Rispetto a tutte le ferrovie svizzere (3,1 TWh, 2025)" + cite("bfe"), "ofRailways", mult],
      ["Potenza, rispetto a un blocco nucleare di Beznau (365 MW, spegnimento nel 2032 e 2033)" + cite("bfe"), "ofBeznauUnit", mult],
      ["Energia, rispetto alla produzione del blocco 1 di Beznau (2,9 TWh, 2025)" + cite("bfe"), "ofBeznauUnitOutput", mult],
      ["Potenza, rispetto a Leibstadt, la centrale nucleare più recente e più grande (1.233 MW, 1984)" + cite("bfe"), "ofLeibstadt", mult],
      ["Energia, rispetto alla produzione di Leibstadt (9,6 TWh, 2025)" + cite("bfe"), "ofLeibstadtOutput", mult]
    ];
    h += '<div class="scroll"><table class="ctx"><thead><tr><th scope="col">In termini svizzeri</th><th scope="col">Oggi</th><th scope="col">2030</th></tr></thead><tbody>';
    rows.forEach(function (r) {
      h += '<tr><th scope="row">' + r[0] + "</th><td>" + ctxRange(ca, r[1], r[2]) + mark + "</td><td>" + ctxRange(cb, r[1], r[2]) + mark + "</td></tr>";
    });
    h += "</tbody></table></div>";

    var pMax = Math.max(rb.totalMW[1], ra.totalMW[1], S.leibstadtMW);
    var eMax = Math.max(cb[1].twhYear, ca[1].twhYear, S.leibstadtTWh);
    h += '<div class="pair charts"><div class="col"><p class="viz-l">Potenza, in MW</p>' + bars([
      { label: "Questo scenario, oggi", value: ra.totalMW, text: range(ra.totalMW, mw), cls: "b-today" },
      { label: "Questo scenario, 2030", value: rb.totalMW, text: range(rb.totalMW, mw), cls: "b-future" },
      { label: "Un blocco nucleare di Beznau" + cite("bfe"), value: S.beznauUnitMW, text: int(S.beznauUnitMW), cls: "b-fix" },
      { label: "Centrale nucleare di Leibstadt" + cite("bfe"), value: S.leibstadtMW, text: int(S.leibstadtMW), cls: "b-fix" }
    ], pMax) + '</div><div class="col"><p class="viz-l">Energia, in TWh all\'anno</p>' + bars([
      { label: "Questo scenario, oggi", value: [ca[0].twhYear, ca[1].twhYear], text: ctxRange(ca, "twhYear", twh), cls: "b-today" },
      { label: "Questo scenario, 2030", value: [cb[0].twhYear, cb[1].twhYear], text: ctxRange(cb, "twhYear", twh), cls: "b-future" },
      { label: "Tutti i centri di calcolo svizzeri, 2024" + cite("dc"), value: S.dataCentresTWh, text: twh(S.dataCentresTWh), cls: "b-fix" },
      { label: "Città di Zurigo, 2024" + cite("zurich"), value: S.zurichTWh, text: "circa " + twh(S.zurichTWh), cls: "b-fix" },
      { label: "Tutte le ferrovie svizzere, 2025" + cite("bfe"), value: S.railwaysTWh, text: twh(S.railwaysTWh), cls: "b-fix" },
      { label: "Produzione blocco 1 di Beznau, 2025" + cite("bfe"), value: S.beznauUnitTWh, text: twh(S.beznauUnitTWh), cls: "b-fix" },
      { label: "Produzione di Leibstadt, 2025" + cite("bfe"), value: S.leibstadtTWh, text: twh(S.leibstadtTWh), cls: "b-fix" }
    ], eMax) + "</div></div>";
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
    var h = '<div class="scroll"><table class="facts"><thead><tr><th scope="col">Sistema</th><th scope="col">Acceleratori</th><th scope="col">Potenza per sistema</th><th scope="col">Usata qui</th><th scope="col">Fascia di prezzo per sistema</th>' +
      '<th scope="col">Kimi K3.1 Pro, tok/s in uscita per chip</th><th scope="col">DeepSeek V4.1 Flash, tok/s in uscita per chip</th></tr></thead><tbody>';
    M.SYSTEMS.forEach(function (s) {
      h += '<tr><th scope="row">' + esc(s.label) + " (" + unitSing(s) + ")</th><td>" + s.gpus + "</td><td>" + powerTextIt(s.powerText) + "</td><td>" + commas(s.powerKw) + " kW</td><td>" +
        unitCost(s.costM[0]) + " - " + unitCost(s.costM[1]) + "</td><td>" + tputText(M.tputAt(s, "kimi", speed)) + "</td><td>" + tputText(M.tputAt(s, "flash", speed)) + "</td></tr>";
    });
    return h + "</tbody></table></div>";
  }

  // Grafico di confronto Oggi vs 2030 per la conclusione.
  function conclusionChartHtml(a, b) {
    var S = M.SWISS;
    var sys = M.SYSTEMS[ref.sys], mod = M.MODELS[ref.model];
    var ra = refRow(a), rb = refRow(b);
    if (!ra.totalMW || !rb.totalMW) {
      return '<p class="note">I ' + unitPlur(sys) + " " + esc(sys.label) + " con " + esc(mod.label) + " non sono stati misurati su InferenceX, quindi non viene mostrato alcun grafico.</p>";
    }
    var ca = ctxPair(ra), cb = ctxPair(rb);
    var tMax = Math.max(a.monthDemand, b.monthDemand, S.swissSpeechMonthTokens, S.allBooksTokens);
    var pMax = Math.max(ra.totalMW[1], rb.totalMW[1], S.beznauUnitMW);
    var eMax = Math.max(ca[1].twhYear, cb[1].twhYear, S.zurichTWh, S.railwaysTWh);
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
      '<p class="viz-l">Potenza necessaria, in GW (con sovraccarico di raffreddamento)</p>' +
      bars([
        { label: "Oggi", value: ra.totalMW, text: range(ra.totalMW, gw) + " (" + range(ra.totalMW, mw) + " MW)", cls: "b-today" },
        { label: "2030", value: rb.totalMW, text: range(rb.totalMW, gw) + " (" + range(rb.totalMW, mw) + " MW)", cls: "b-future" },
        { label: "Un blocco nucleare di Beznau" + cite("bfe"), value: S.beznauUnitMW, text: gw(S.beznauUnitMW) + " (" + int(S.beznauUnitMW) + " MW)", cls: "b-fix" }
      ], pMax, "short") +
      '<p class="viz-l">Elettricità all\'anno, in TWh (24/7 a piena potenza, con costo annuo)</p>' +
      bars([
        { label: "Oggi", value: [ca[0].twhYear, ca[1].twhYear], text: ctxRange(ca, "twhYear", twh) + " TWh (" + range(ra.elecYear, chf) + " / anno)", cls: "b-today" },
        { label: "2030", value: [cb[0].twhYear, cb[1].twhYear], text: ctxRange(cb, "twhYear", twh) + " TWh (" + range(rb.elecYear, chf) + " / anno)", cls: "b-future" },
        { label: "Città di Zurigo, 2024" + cite("zurich"), value: S.zurichTWh, text: "circa " + twh(S.zurichTWh) + " TWh", cls: "b-fix" },
        { label: "Tutte le ferrovie svizzere, 2025" + cite("bfe"), value: S.railwaysTWh, text: twh(S.railwaysTWh) + " TWh", cls: "b-fix" }
      ], eMax, "short") +
      '<p class="viz-l">Costo d\'acquisto dell\'hardware, in USD (solo ' + unitPlur(sys) + ")</p>" +
      bars([
        { label: "Oggi", value: ra.hardware, text: range(ra.hardware, usd), cls: "b-today" },
        { label: "2030", value: rb.hardware, text: range(rb.hardware, usd), cls: "b-future" },
        { label: "Galleria di base del San Gottardo" + cite("gotthard"), value: S.gotthardUSD, text: "circa " + usd(S.gotthardUSD) + " (CHF 12,2 mld)", cls: "b-fix" }
      ], hMax, "short") +
      '<p class="note">' + unitPlur(sys) + " " + esc(sys.label) + " con un modello delle dimensioni di " + esc(mod.label) + " a " + a.speed + ' token al secondo per utente (modificabile nel <a href="#power">passo 5</a>). Le barre grigie sono valori di riferimento svizzeri.</p></div>';
  }

  // Conclusione pratica: segue il sistema e il modello selezionati nel passo 5.
  function conclusionHtml(a, b) {
    var sys = M.SYSTEMS[ref.sys], mod = M.MODELS[ref.model];
    var ra = refRow(a), rb = refRow(b);
    var firstPara;
    if (!ra.totalMW || !rb.totalMW) {
      firstPara = "<p><strong>Cosa serve per coprire la domanda svizzera.</strong> I " + unitPlur(sys) + " " + esc(sys.label) + " con un modello delle dimensioni di " + esc(mod.label) +
        ' non sono stati misurati su InferenceX. Seleziona un altro sistema o modello nel <a href="#power">passo 5</a> per vedere qui le cifre di hardware ed energia.</p>';
    } else {
      var cb = M.context(rb.totalMW[1]);
      function units(r) { return "circa " + range(r.systems, sig3) + " " + unitWord(sys, r); }
      function span(pair, f) { var x = f(pair[0]), y = f(pair[1]); return x === y ? "circa " + x : "tra circa " + x + " e " + y; }
      firstPara = "<p><strong>Cosa serve per coprire la domanda svizzera.</strong> Per servire un modello delle dimensioni di " + esc(mod.label) + " in Svizzera nel 2030 su " + unitPlur(sys) + " " + esc(sys.label) + ", il Paese avrebbe bisogno di " +
        units(rb) + " (" + range(rb.totalMW, gw) + " con il raffreddamento, contro " + units(ra) + " e " + range(ra.totalMW, mw) + " MW oggi). " +
        "Funzionando a piena potenza tutto l'anno, ciò richiede circa " + twh(cb.twhYear) + " TWh di elettricità, pari a circa " + mult(cb.ofZurich) + (cb.ofZurich < 0.9995 ? " del" : " il") + " consumo elettrico della città di Zurigo (e " + mult(cb.ofBeznauUnit) +
        (cb.ofBeznauUnit < 0.9995 ? " di" : "") + " un blocco nucleare di Beznau). I soli " + unitPlur(sys) + " costano " +
        span(rb.hardware, usd) + " nel 2030 (contro " + span(ra.hardware, usd) + " oggi), più " + range(rb.elecYear, chf) + " all'anno di elettricità a piena potenza. Questo copre solo la domanda svizzera; la capacità costruita oltre questa soglia (o la capacità notturna venduta all'estero) rende la Svizzera un esportatore netto di token.</p>";
    }
    return firstPara +
      "<p><strong>Token al mese e il loro valore.</strong> Secondo queste ipotesi, la Svizzera consuma circa " + tokens(a.monthDemand) + " di token in uscita al mese oggi e circa " +
      tokens(b.monthDemand) + " nel 2030. Facendo girare lo stesso hardware ininterrottamente per 30 giorni si potrebbero produrre fino a " + tokens(a.monthCapacity) + " di token al mese oggi e " +
      tokens(b.monthCapacity) + " nel 2030. Stimare quanto valgano questi token è molto difficile, perché dipende dal lavoro che svolgono, dall'evoluzione dei prezzi dei token e da quanta parte di quel valore resta in Svizzera.</p>" +
      "<p><strong>Capacità inutilizzata di notte.</strong> Poiché l'hardware è dimensionato per la giornata lavorativa svizzera, in media ne viene usato solo circa il " +
      pct(a.utilisation) + " oggi e il " + pct(b.utilisation) + " nel 2030. Il restante " + pct(1 - a.utilisation) + " e " + pct(1 - b.utilisation) +
      " rimane libero soprattutto la sera e di notte. Spostare in quelle ore il lavoro batch e gli agenti in background svizzeri è l'utilizzo più semplice. Servire altri fusi orari come Giappone, Corea del Sud o California è un'altra opzione, sebbene gli elevati prezzi svizzeri dell'elettricità e le norme sui dati rendano più difficili le esportazioni puramente notturne.</p>";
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
      '<th scope="col">Modello grande (Kimi K3.1 Pro)</th><th scope="col">Modello medio (DeepSeek V4.1 Flash)</th></tr></thead><tbody>';
    M.SYSTEMS.forEach(function (s) {
      h += '<tr><th scope="row">' + esc(s.label) + " (" + unitSing(s) + ")</th><td>" + cell(s, "kimi") + "</td><td>" + cell(s, "flash") + "</td></tr>";
    });
    return h + "</tbody></table></div>" +
      '<p class="note">Sistema più recente per primo. Solo potenza dei sistemi, senza sovraccarico. Simboli come nel passo 4: (stima) è una nostra stima, * non raggiunge la velocità, ** non è stato misurato.</p>';
  }

  // Prezzo indicativo tutto incluso per 1 milione di token in uscita per il sistema e modello selezionati.
  function tokenPriceNoteHtml(b) {
    var sys = M.SYSTEMS[ref.sys], mod = M.MODELS[ref.model];
    var rb = refRow(b);
    if (!rb.tps || !rb.totalMW) return "";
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
    return "<p><strong>Prezzo indicativo per 1 milione di token in uscita (" + esc(sys.label) + " con " + esc(mod.label) + ").</strong> " +
      "Assumendo un ammortamento dell'hardware su 4 anni (prezzo medio), un 40% aggiuntivo per costruzione del centro di calcolo, rete, archiviazione e gestione, più l'elettricità del 2030 (convertita a CHF 0,85 per USD), " +
      "il costo di pareggio è di circa " + p(beFull) + " per milione di token in uscita con utilizzo pieno 24/7 e circa " + p(beUtil) + " con utilizzo del " + pct(b.utilisation) + " (solo orario lavorativo svizzero). " +
      "Aggiungendo un margine d'esercizio del 30% si ottiene un prezzo di vendita di circa " + p(priceFull) + " - " + p(priceUtil) + " per milione di token in uscita (che copre anche i token in ingresso, poiché tutti i chip di prefill sono conteggiati).</p>";
  }

  // ---- Collegamenti ------------------------------------------------------

  function update() {
    var a = M.compute(state.today, speed), b = M.compute(state.future, speed);
    updateDerived("today", a);
    updateDerived("future", b);
    setHtml("people-out-today", peopleOut(a));
    setHtml("people-out-future", peopleOut(b));
    var maxAgents = 0;
    a.classes.concat(b.classes).forEach(function (c) { maxAgents = Math.max(maxAgents, c.agents); });
    setHtml("agents-out-today", agentsOut(a, maxAgents));
    setHtml("agents-out-future", agentsOut(b, maxAgents));
    setHtml("day-out", dayOut(a, b));
    setHtml("busy-out-today", busyOut(a));
    setHtml("busy-out-future", busyOut(b));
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
      { title: "Energia al giorno", f: function (r) { return r.energyMWh ? range(r.energyMWh, mwh) + " MWh" : "Non misurato"; } }
    ], false));
    setText("cost-table-h", "Costo per soddisfare la domanda nazionale stimata (" + tokens(a.total) + " token/giorno oggi, " + tokens(b.total) + " nel 2030), per sistema");
    setHtml("cost-table", fullTable(a, b, [COL_SYSTEMS,
      { title: "Hardware, acquisto unico", f: function (r) { return r.hardware ? range(r.hardware, usd) : "Non misurato"; } },
      { title: "Elettricità all'anno", f: function (r) { return r.elecYear ? range(r.elecYear, chf) : "Non misurato"; } }
    ], false));
    setHtml("token-price-note", tokenPriceNoteHtml(b));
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
    var v = parseFloat(t.value);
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
    }
    var twin = twinOf(t);
    if (e.type === "change") {
      state[sc] = M.sanitise(s);
      t.value = val(readField(sc, field));
      if (twin) twin.value = t.value;
    } else if (twin) {
      twin.value = val(readField(sc, field));
    }
    update();
  }

  function onClick(e) {
    var t = e.target;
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
        }
        state[rsc] = M.sanitise(state[rsc]);
        var inp = document.getElementById(rsc + "-" + rfield);
        if (inp) {
          inp.value = val(readField(rsc, rfield));
          var tw = twinOf(inp);
          if (tw) tw.value = inp.value;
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
    setHtml("ref-box", refSelects());
    setHtml("facts", factsHtml());
    var app = document.getElementById("app");
    app.addEventListener("input", onInput);
    app.addEventListener("change", onInput);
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
