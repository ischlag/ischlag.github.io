/* Token importer: page logic (Swiss Standard German). Needs model.js loaded first (global TokenModel). */
(function () {
  "use strict";

  var M = window.TokenModel;
  var SCENARIOS = [
    { key: "today", label: "Heute", defaults: M.defaultsToday },
    { key: "future", label: "2030", defaults: M.defaults2030 }
  ];
  var state = {};
  var DEFAULTS = {};
  SCENARIOS.forEach(function (sc) { state[sc.key] = sc.defaults(); DEFAULTS[sc.key] = sc.defaults(); });

  // Reference system and model for the summary, power and cost steps.
  var ref = { sys: 0, model: 0 };

  var TIER_LABEL = {
    none: "Keine wesentliche Nutzung",
    chat: "Chat-Nutzende",
    agent: "Agenten-Nutzende",
    power: "Power-Agenten-Nutzende"
  };
  var SIZE_CLASS_LABEL = {
    micro: "Mikrounternehmen (1 bis 9 Beschäftigte)",
    small: "Kleinunternehmen (10 bis 49 Beschäftigte)",
    medium: "Mittlere Unternehmen (50 bis 249 Beschäftigte)",
    large: "Grossunternehmen (250 und mehr Beschäftigte)"
  };
  var SIZE_CLASS_SHORT = {
    micro: "Mikro (1 bis 9)",
    small: "Klein (10 bis 49)",
    medium: "Mittel (50 bis 249)",
    large: "Gross (250 und mehr)"
  };
  var MODEL_SIZE = {
    kimi: "2.8 Bio. gesamt, 104 Mrd. aktiv",
    muse: "816 Mrd. gesamt, 42 Mrd. aktiv",
    flash: "552 Mrd. gesamt, 16 Mrd. aktiv"
  };

  function unitName(unit, plural) {
    if (unit === "rack") return plural ? "Racks" : "Rack";
    if (unit === "node") return "Knoten";
    return unit;
  }
  function powerTextDe(text) {
    return String(text).replace(" to ", " bis ").replace(/^about /, "rund ");
  }

  // ---- Number formatting -------------------------------------------------

  function commas(s) {
    var parts = String(s).split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, "'");
    return parts.join(".");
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
    if (v >= 1e12) return fixed(v / 1e12, 2) + " Billionen";
    if (v >= 1e9) return scaled(v / 1e9) + " Milliarden";
    if (v >= 1e6) return scaled(v / 1e6) + " Millionen";
    return sig3(v);
  }
  function people(v) {
    if (v >= 1e6) return fixed(v / 1e6, 2) + " Millionen";
    return sig3(v);
  }
  function rate(v) {
    if (v >= 1e9) return fixed(v / 1e9, 2) + " Mrd. Tok/s";
    if (v >= 1e6) return fixed(v / 1e6, 2) + " Mio. Tok/s";
    return sig3(v) + " Tok/s";
  }
  function money(prefix, v) {
    if (v >= 1e12) return prefix + fixed(v / 1e12, 2) + " Bio.";
    if (v >= 1e9) return prefix + fixed(v / 1e9, 1) + " Mrd.";
    if (v >= 1e7) return prefix + int(v / 1e6) + " Mio.";
    if (v >= 1e6) return prefix + fixed(v / 1e6, 1) + " Mio.";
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
  // A ratio as "34%" below one and "1.6-mal" above.
  function mult(r) { return r < 0.9995 ? pct(r) : (r < 9.95 ? fixed(r, 1) : int(r)) + "-mal"; }
  // Cost of one system, given in million USD: "$5 Mio.", "$6.5 Mio.", "$0.40 Mio.".
  function unitCost(m) { return "$" + (m >= 1 ? String(m) : m.toFixed(2)) + " Mio."; }
  function range(pair, f) {
    var a = f(pair[0]), b = f(pair[1]);
    return a === b ? a : a + " bis " + b;
  }
  function plain(v) { return String(Math.round(v * 10) / 10); }
  // Value shown in an input field: enough decimals for small values such as 0.19.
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
    return '<details class="why-box"><summary>Warum?</summary><p class="ctl-why">' + t + "</p></details>";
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
        '" step="' + (o.sstep || o.step) + '" value="' + val(value) + '" aria-label="' + esc(label) + ', Schieberegler">';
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
      '" title="Auf Standardwert zurücksetzen (' + defDisp + (o.unit ? " " + o.unit : "") +
      ')" aria-label="Auf Standardwert zurücksetzen (' + defDisp + ')" hidden>&#8634;</button></div></div>';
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
    return '<div class="tier"><h4 class="tier-h">Wie viele Personen sind in jeder Gruppe?</h4>' +
      '<p class="tier-p">Stellen Sie den Anteil jeder Gruppe ein. Alle übrigen haben keine wesentliche Nutzung.</p>' +
      ctl(sc, "shareChat", "Chat-Nutzende", s.shareChat, { max: 100, step: 0.1, unit: "%", smax: 100, sstep: 0.5, strong: true }) +
      derived(sc, "n-chat") +
      ctl(sc, "shareAgent", "Agenten-Nutzende", s.shareAgent, { max: 100, step: 0.1, unit: "%", smax: 50, sstep: 0.5, strong: true }) +
      derived(sc, "n-agent") +
      ctl(sc, "sharePower", "Power-Agenten-Nutzende", s.sharePower, { max: 100, step: 0.1, unit: "%", smax: 20, sstep: 0.1, strong: true }) +
      derived(sc, "n-power") +
      derived(sc, "none") + "</div>" +

      '<div class="tier">' + tierHead("t-chat", "Wie viel nutzen Chat-Nutzende KI?", "Stellen einem Chat-Assistenten Fragen und arbeiten mit seinen Antworten.") +
      ctl(sc, "chatMinutes", "Zeit für die Interaktion", s.chatMinutes, { step: 1, unit: "Min./Tag", smax: 240, sstep: 5 }) +
      ctl(sc, "chatTokHour", "Modellausgabe pro Interaktionsstunde", s.chatTokHour, { step: 500, unit: "Tokens", wide: true }) +
      derived(sc, "chat") + "</div>" +

      '<div class="tier"><h4 class="tier-h">Wie viele Tokens erzeugt ein Agent pro Stunde?</h4>' +
      '<p class="tier-p">Ein Agent, der eine Stunde läuft, einschliesslich Warten auf Tools und auf den Menschen.</p>' +
      ctl(sc, "agentTokHour", "Ausgabe-Tokens pro Agentenstunde", s.agentTokHour, { step: 1000, unit: "Tokens", smax: 108000, sstep: 1000, wide: true }) +
      derived(sc, "agent-hour") + "</div>" +

      '<div class="tier">' + tierHead("t-agent", "Wie viel nutzen Agenten-Nutzende KI?", "Lassen einen KI-Agenten einen Teil des Tages im Hintergrund laufen.") +
      ctl(sc, "agentHours", "Stunden pro Tag, die die Agenten laufen", s.agentHours, { max: 24, step: 0.5, unit: "Std./Tag", smax: 12, sstep: 0.5 }) +
      ctl(sc, "agentParallel", "Gleichzeitig laufende Agenten im Schnitt", s.agentParallel, { step: 0.1, unit: "Agenten", smax: 10, sstep: 0.5 }) +
      derived(sc, "agent") + "</div>" +

      '<div class="tier">' + tierHead("t-power", "Wie viel nutzen Power-Agenten-Nutzende KI?", "Vor allem Softwareentwickelnde, die den ganzen Tag mehrere Agenten steuern.") +
      ctl(sc, "powerHours", "Stunden pro Tag, die die Agenten laufen", s.powerHours, { max: 24, step: 0.5, unit: "Std./Tag", smax: 12, sstep: 0.5 }) +
      ctl(sc, "powerParallel", "Gleichzeitig laufende Agenten im Schnitt", s.powerParallel, { step: 0.1, unit: "Agenten", smax: 10, sstep: 0.5 }) +
      derived(sc, "power") + "</div>" +

      '<p class="reset"><button type="button" data-scenario="' + sc + '" data-reset="1">Alle Eingaben für ' +
      (sc === "today" ? "heute" : "2030") + " zurücksetzen</button></p>";
  }

  function agentControls(sc) {
    var s = state[sc];
    return '<div class="tier"><h4 class="tier-h">Wie viele autonome Agenten, und wie viel arbeiten sie?</h4>' +
      ctl(sc, "agentsPer100", "Autonome Agenten pro 100 Erwerbstätige", s.agentsPer100, { step: 0.1, unit: "Agenten", smax: 20, sstep: 0.1 }) +
      ctl(sc, "alwaysOnHours", "Stunden pro Tag, die ein autonomer Agent arbeitet", s.alwaysOnHours, { max: 24, step: 0.5, unit: "Stunden pro Tag", smax: 24, sstep: 0.5 }) +
      derived(sc, "agent-equiv") + "</div>";
  }

  function overheadControls(sc) {
    return '<div class="tier">' +
      ctl(sc, "overhead", "Zuschlag für Kühlung und Gebäude", state[sc].overhead, { min: 0, max: 200, step: 1, unit: "%", smax: 60, sstep: 1 }) +
      "</div>";
  }

  function costControls(sc) {
    return '<div class="tier">' +
      ctl(sc, "price", "Strompreis", state[sc].price, { step: 0.01, pre: "CHF", unit: "pro kWh", smax: 0.5, sstep: 0.01 }) +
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
    var h = '<p class="speed-l" id="speed-l">Zielgeschwindigkeit wählen (Tokens pro Sekunde pro Nutzendem)</p>' +
      '<div class="speed-pick" role="group" aria-labelledby="speed-l">';
    M.SPEEDS.forEach(function (v) {
      h += '<button type="button" data-speed="' + v + '" aria-pressed="' + (v === speed ? "true" : "false") + '">' + v +
        (v === M.DEFAULT_SPEED ? " (Standard)" : "") + "</button>";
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
        var name = M.MODELS[j].label + " auf " + sys.label.replace(/ (NVL72|8-GPU)$/, "");
        if (row.kind === "estimate") est.push(int(row.tps[0]) + " bis " + int(row.tps[1]));
        else if (row.kind === "below-target") fail.push(name + " (schnellster gemessener Punkt: " + row.at + ", mit " + row.tps[0] + " Ausgabe-Tokens pro Sekunde und Chip)");
        else if (row.kind === "not-run") notRun.push(name);
        else if (row.at !== r.speed) above.push(name + " bei " + row.at);
      });
    });
    function list(a) { return a.length > 1 ? a.slice(0, -1).join(", ") + " und " + a[a.length - 1] : a[0]; }
    var h = "";
    if (est.length) h += "<p><strong>(Schätzung)</strong> InferenceX hat kein Ergebnis für DeepSeek V4.1 Flash auf Vera Rubin. Die Spanne ist unsere eigene Schätzung von " + est[0] +
      " Ausgabe-Tokens pro Sekunde und Chip. Wir leiten sie ab aus " +
      "einer vLLM-Messung auf einem Vera-Rubin-Rack, veröffentlicht am 12. November 2026" + citeVllm() + ". Die Messung zählt alle Tokens. Umgerechnet auf Ausgabe-Tokens ergibt das" +
      " rund 12'400 pro Chip bei 387 Tokens pro Sekunde und Nutzendem sowie rund 18'800 in der Spitze. Alle hier angebotenen Geschwindigkeiten liegen unter 387, daher verwenden wir für alle dieselbe Spanne.</p>";
    if (fail.length) h += "<p><strong>*</strong> Diese Systeme erreichen in keinem InferenceX-Ergebnis " + r.speed + " Tokens pro Sekunde und Nutzendem: " + list(fail) +
      ". Die Zeile zeigt, was der Durchsatz an diesem Punkt bedeuten würde. Das System kann das Modell nicht in der gewählten Geschwindigkeit bedienen.</p>";
    if (notRun.length) h += "<p><strong>**</strong> Auf InferenceX nicht gemessen: " + list(notRun) + ". Es wird kein Wert angezeigt.</p>";
    if (above.length) h += "<p>Für manche Systeme hat InferenceX kein Ergebnis, das so langsam ist wie " + r.speed + " Tokens pro Sekunde und Nutzendem. Wir verwenden dann das langsamste vorhandene Ergebnis: " + list(above) +
      ". Alle übrigen Werte sind zwischen den beiden benachbarten InferenceX-Ergebnissen interpoliert.</p>";
    else h += "<p>Alle Werte sind zwischen den beiden benachbarten InferenceX-Ergebnissen interpoliert.</p>";
    return h;
  }

  function refSelects() {
    var h = '<div class="ref-pick"><div class="ctl"><label for="ref-system">System</label><select id="ref-system">';
    M.SYSTEMS.forEach(function (s, i) {
      h += '<option value="' + i + '"' + (i === ref.sys ? " selected" : "") + ">" + esc(s.label) + " " + unitName(s.unit, false) + "</option>";
    });
    h += '</select></div><div class="ctl"><label for="ref-model">Betriebenes Modell</label><select id="ref-model">';
    [2, 1, 0].forEach(function (i) {
      var m = M.MODELS[i];
      h += '<option value="' + i + '"' + (i === ref.model ? " selected" : "") + ">" + esc(m.label) +
        [" (gross, 104 Mrd. aktiv)", " (mittel, 42 Mrd. aktiv)", " (klein, 16 Mrd. aktiv)"][i] + "</option>";
    });
    return h + '</select></div><p class="ref-note">Der Vergleich unten und das Fazit hängen von dieser Auswahl ab.</p></div>';
  }

  // ---- Step outputs ------------------------------------------------------

  var TIER_CLS = { none: "t-none", chat: "t-chat", agent: "t-agent", power: "t-power" };

  function updateDerived(sc, r) {
    var t = r.tiers;
    setText(sc + "-d-none", "Keine wesentliche Nutzung: die übrigen " + plain(t[0].share) + "%, " + people(t[0].people) + " Personen.");
    ["chat", "agent", "power"].forEach(function (k, i) {
      var x = t[i + 1];
      setText(sc + "-d-n-" + k, people(x.people) + " Personen");
      var inp = r.input, how;
      if (k === "chat") {
        how = plain(inp.chatMinutes) + " Minuten × " + int(inp.chatTokHour) + " Tokens pro Stunde";
      } else {
        var hrs = k === "agent" ? inp.agentHours : inp.powerHours, par = k === "agent" ? inp.agentParallel : inp.powerParallel;
        how = plain(hrs) + " Stunden × " + plain(par) + (par === 1 ? " Agent × " : " Agenten × ") + int(inp.agentTokHour) + " Tokens pro Agentenstunde";
      }
      setText(sc + "-d-" + k, how + " = " + sig3(x.perPerson) + " Ausgabe-Tokens pro Tag und Person");
    });
    setText(sc + "-d-agent-equiv", plain(r.input.alwaysOnHours) + " Stunden × " + int(r.input.agentTokHour) + " Tokens pro Agentenstunde = " + sig3(r.input.tokensPerAgent) + " Ausgabe-Tokens pro Tag und Agent");
    var maxPerHour = r.speed * 3600;
    setText(sc + "-d-agent-hour", plain(r.agentHourTokens / maxPerHour * 100) + "% der " + int(maxPerHour) + " Tokens, die ein Agent bei " + r.speed + " Tokens pro Sekunde ohne Pause in einer Stunde erzeugen würde");
  }

  function peopleOut(r) {
    var used = r.tiers.slice(1);
    var h = figure("Von Menschen ausgelöste Ausgabe-Tokens pro Tag", tokens(r.human));
    h += '<p class="viz-l">Personen, nach Gruppe</p>' + stack(r.tiers.map(function (t) {
      return { cls: TIER_CLS[t.key], frac: t.share / 100 };
    }));
    h += '<p class="viz-l">Tokens, nach Gruppe</p>' + stack(used.map(function (t) {
      return { cls: TIER_CLS[t.key], frac: r.human > 0 ? t.tokens / r.human : 0 };
    }));
    h += '<div class="scroll"><table class="mini"><thead><tr><th scope="col">Gruppe</th><th scope="col">Personen</th><th scope="col">Tokens pro Tag</th></tr></thead><tbody>';
    r.tiers.forEach(function (t) {
      h += '<tr><th scope="row"><span class="sw ' + TIER_CLS[t.key] + '" aria-hidden="true"></span>' + esc(TIER_LABEL[t.key] || t.label) + "</th>" +
        "<td>" + plain(t.share) + "%</td>" +
        "<td>" + (t.key === "none" ? "0" : tokens(t.tokens) + " (" + pct(r.human > 0 ? t.tokens / r.human : 0) + ")") + "</td></tr>";
    });
    return h + "</tbody></table></div>";
  }

  function agentsOut(r) {
    return '<div class="figs">' + figure("Autonome Agenten", sig3(r.agents)) +
      figure("Deren Ausgabe-Tokens pro Tag", tokens(r.alwaysOn)) + "</div>";
  }

  function dayOut(a, b) {
    var max = Math.max(a.total, b.total);
    function col(label, r) {
      return '<div class="col"><h3 class="col-h">' + label + "</h3>" +
        '<div class="figs">' +
        figure("Ausgabe-Tokens pro Arbeitstag", tokens(r.total), sig3(r.perEmployed) + " pro erwerbstätige Person") +
        figure("Spitzen-Token-Rate", rate(r.rate), sig3(r.sessions) + " Chats und Agenten gleichzeitig") +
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
        '</span></span><span class="bar-v">' + tokens(r.human) + " durch Menschen, " + tokens(r.alwaysOn) + " autonom</span></div>";
    }
    var times = a.total > 0 ? b.total / a.total : 0;
    return '<div class="pair">' + col("Heute", a) + col("2030", b) + "</div>" +
      '<div class="bars wide-v">' + row("Heute", a) + row("2030", b) + "</div>" +
      '<p class="note"><span class="sw t-chat" aria-hidden="true"></span>Chat-Nutzende ' +
      '<span class="sw t-agent" aria-hidden="true"></span>Agenten-Nutzende ' +
      '<span class="sw t-power" aria-hidden="true"></span>Power-Agenten-Nutzende ' +
      '<span class="sw k-always" aria-hidden="true"></span>Autonome Agenten. ' +
      "Der Gesamtwert für 2030 ist " + (times < 9.95 ? fixed(times, 1) : int(times)) + "-mal so hoch wie heute.</p>";
  }

  // ---- Systems -----------------------------------------------------------

  var MARK = { "measured": "", "estimate": " (Schätzung)", "below-target": "*", "not-run": "**" };

  function countText(row) { return row.systems ? range(row.systems, int) + MARK[row.kind] : "Nicht gemessen" + MARK[row.kind]; }
  function unitWord(sys, row) { return unitName(sys.unit, !(row.systems && row.systems[1] === 1)); }
  function modelTitle(j) {
    var m = M.MODELS[j];
    return ["Grosses Modell: ", "Mittleres Modell: ", "Kleines Modell: "][j] + esc(m.label) + " (" + (MODEL_SIZE[m.key] || m.size) + ")";
  }

  function systemsChart(a, b) {
    var m0 = M.MODELS[0], m1 = M.MODELS[1], m2 = M.MODELS[2];
    var h = '<div class="model-pick-wrap">' +
      '<p class="speed-l" id="model-l">Modell wählen</p>' +
      '<div class="model-pick" role="group" aria-labelledby="model-l">' +
      '<button type="button" data-pick-model-btn="2" aria-pressed="' + (ref.model === 2 ? "true" : "false") + '"><span class="sw m-small" aria-hidden="true"></span>Klein: ' + esc(m2.label) + " (" + (MODEL_SIZE[m2.key] || m2.size) + ")</button>" +
      '<button type="button" data-pick-model-btn="1" aria-pressed="' + (ref.model === 1 ? "true" : "false") + '"><span class="sw m-mid" aria-hidden="true"></span>Mittel: ' + esc(m1.label) + " (" + (MODEL_SIZE[m1.key] || m1.size) + ")</button>" +
      '<button type="button" data-pick-model-btn="0" aria-pressed="' + (ref.model === 0 ? "true" : "false") + '"><span class="sw m-large" aria-hidden="true"></span>Gross: ' + esc(m0.label) + " (" + (MODEL_SIZE[m0.key] || m0.size) + ")</button>" +
      "</div></div>";

    var cmpIdx = (b.systems[ref.sys].rows[0].systems && b.systems[ref.sys].rows[1].systems && b.systems[ref.sys].rows[2].systems) ? ref.sys : 0;
    var cs = M.SYSTEMS[cmpIdx];
    var rk = b.systems[cmpIdx].rows[0], rm = b.systems[cmpIdx].rows[1], rf = b.systems[cmpIdx].rows[2];
    if (rk.systems && rm.systems && rf.systems) {
      var ratio = rf.systems[1] > 0 ? rk.systems[1] / rf.systems[1] : 0;
      var multText = ratio >= 10 ? int(ratio) + "-mal" : fixed(ratio, 1) + "-mal";
      var maxCmp = Math.max(rk.systems[1], rm.systems[1], rf.systems[1]);
      h += '<div class="model-cmp">' +
        '<p class="model-cmp-h"><strong>Für ' + rate(b.rate) + " im Jahr 2030 auf " + esc(cs.label) + ":</strong> rund " + multText + " weniger " + unitName(cs.unit, true) + " mit dem kleinsten Modell</p>" +
        bars([
          { label: "DeepSeek V4.1 Flash (16 Mrd. aktiv)", value: rf.systems, text: range(rf.systems, int) + " " + unitWord(cs, rf), cls: ref.model === 2 ? "b-ms-hi" : "b-ms-lo" },
          { label: "Muse Spark Open (42 Mrd. aktiv)", value: rm.systems, text: range(rm.systems, int) + " " + unitWord(cs, rm), cls: ref.model === 1 ? "b-mm-hi" : "b-mm-lo" },
          { label: "Kimi K3.1 Pro (104 Mrd. aktiv)", value: rk.systems, text: range(rk.systems, int) + " " + unitWord(cs, rk), cls: ref.model === 0 ? "b-ml-hi" : "b-ml-lo" }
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
        return '<div class="tps-wrap"><span class="tps-bar" aria-hidden="true"></span><span class="tps-v tps-na">Nicht gemessen**</span></div>';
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
      '<p class="speed-l">System wählen (Zeile anklicken)</p>' +
      '<span class="sys-legend">' +
      '<span><span class="sw m-small" aria-hidden="true"></span>DeepSeek V4.1 Flash</span>' +
      '<span><span class="sw m-mid" aria-hidden="true"></span>Muse Spark Open</span>' +
      '<span><span class="sw m-large" aria-hidden="true"></span>Kimi K3.1 Pro</span>' +
      "</span></div>" +
      '<div class="scroll"><table class="chart"><colgroup>' +
      '<col class="c-sys"><col class="c-gpu"><col class="c-yr"><col class="c-t"><col class="c-f"><col class="c-tps">' +
      '</colgroup><thead><tr><th scope="col" rowspan="2">System</th><th scope="col" rowspan="2">GPUs</th><th scope="col" rowspan="2">Jahr</th>' +
      '<th scope="colgroup" colspan="2" class="grp-h">Benötigte Systeme für Spitzenrate</th>' +
      '<th scope="col" rowspan="2" class="tps-h">Durchsatz pro GPU</th></tr>' +
      '<tr><th scope="col">Heute</th><th scope="col">2030</th></tr></thead><tbody>';

    M.SYSTEMS.forEach(function (sys, i) {
      var rowsA = a.systems[i].rows, rowsB = b.systems[i].rows;
      var ra = rowsA[ref.model], rb = rowsB[ref.model];
      var sel = i === ref.sys;
      var canPick = !!(ra.systems && rb.systems);
      var cls = (ra.kind === "measured" ? "" : "flagged") + (sel ? " is-ref" : "") + (canPick ? " pickable" : "");
      var yr = sys.year || ({ vr: 2026, gb300: 2025, gb200: 2024, b300: 2025, b200: 2024, mi355x: 2025, h200: 2024 })[sys.key] || "";
      var pickAttr = canPick ? ' data-pick-sys="' + i + '" data-pick-model="' + ref.model + '"' : "";
      h += "<tr" + (cls.trim() ? ' class="' + cls.trim() + '"' : "") + pickAttr + '><th scope="row">' + esc(sys.label) + " " + unitName(sys.unit, true) + "</th>" +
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
  // The columns are grouped under "Heute" and "2030" so that every number
  // says which scenario it belongs to. markRef highlights the selected row.
  function fullTable(a, b, cols, markRef) {
    var n = cols.length;
    var h = '<div class="scroll"><table class="full"><thead><tr><th scope="col" rowspan="2">System</th><th scope="col" rowspan="2">Erschienen</th>' +
      '<th scope="colgroup" colspan="' + n + '" class="g-today">Heute</th>' +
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
        h += "<tr" + (cls.trim() ? ' class="' + cls.trim() + '"' : "") + '><th scope="row">' + esc(sys.label) + " " + unitName(sys.unit, true) + MARK[ra.kind] +
          (sel ? ' <span class="tag">gewählt</span>' : "") + '</th><td class="n">' + yr + "</td>";
        [ra, rb].forEach(function (r) {
          cols.forEach(function (c, k) { h += "<td" + (k === 0 ? ' class="g-first"' : "") + ">" + c.f(r) + "</td>"; });
        });
        h += "</tr>";
      });
      h += "</tbody>";
    });
    return h + "</table></div>";
  }
  var COL_SYSTEMS = { title: "Systeme", f: function (r) { return r.systems ? range(r.systems, int) : "Nicht gemessen"; } };

  function refRow(r) { return r.systems[ref.sys].rows[ref.model]; }
  function refName() {
    return esc(M.SYSTEMS[ref.sys].label) + " " + unitName(M.SYSTEMS[ref.sys].unit, true) + " mit " + esc(M.MODELS[ref.model].label);
  }

  function summaryHtml(a, b) {
    var sys = M.SYSTEMS[ref.sys];
    function row(label, r) {
      var rr = refRow(r);
      return '<div class="sum-row"><span class="sum-k">' + label + "</span>" +
        "<span><b>" + tokens(r.total) + '</b> <span class="lg">Tokens pro Tag</span><span class="sm">Tokens/Tag</span></span>' +
        "<span><b>" + sig3(r.sessions) + '</b> <span class="lg">Chats und Agenten gleichzeitig</span><span class="sm">Sitzungen</span></span>' +
        "<span><b>" + countText(rr) + "</b> " + unitWord(sys, rr) + "</span></div>";
    }
    return row("Heute", a) + row("2030", b) +
      '<div class="sum-ref">' + esc(sys.label) + ", " + esc(M.MODELS[ref.model].label) + "</div>";
  }

  // ---- Power and cost for the reference ----------------------------------

  function ctxPair(row) { return [M.context(row.totalMW[0]), M.context(row.totalMW[1])]; }
  function ctxRange(pair, key, f) { return range([pair[0][key], pair[1][key]], f); }

  function powerOut(a, b) {
    var S = M.SWISS;
    var ra = refRow(a), rb = refRow(b);
    if (!ra.totalMW || !rb.totalMW) {
      return '<p class="ref-line">Für ' + refName() + ' (<a href="#machines">in Schritt 4 ändern</a>): auf InferenceX nicht gemessen, daher wird keine Leistungs- oder Energieschätzung angezeigt.</p>';
    }
    var ca = ctxPair(ra), cb = ctxPair(rb);
    var mark = MARK[ra.kind];
    function col(label, r, c) {
      return '<div class="col"><h3 class="col-h">' + label + "</h3>" + '<div class="figs">' +
        figure("Leistung, mit Zuschlag", range(r.totalMW, mw) + " MW" + mark) +
        figure("Energie pro Jahr", ctxRange(c, "twhYear", twh) + " TWh" + mark, ctxRange(c, "ofFinalConsumption", pct) + " des Schweizer Stromverbrauchs") +
        "</div></div>";
    }
    var h = '<p class="ref-line">Für <strong>' + refName() + '</strong> (<a href="#machines">in Schritt 4 ändern</a>):</p>' +
      '<div class="pair">' + col("Heute", ra, ca) + col("2030", rb, cb) + "</div>";

    var rows = [
      ["Anteil am Schweizer Elektrizitätsendverbrauch (58.0 TWh, 2025)" + cite("bfe"), "ofFinalConsumption", pct],
      ["Im Verhältnis zu allen Schweizer Rechenzentren (2.1 TWh, 2024)" + cite("dc"), "ofDataCentres", mult],
      ["Im Verhältnis zur Stadt Zürich (rund 2.7 TWh, 2024)" + cite("zurich"), "ofZurich", mult],
      ["Im Verhältnis zu allen Schweizer Bahnen (3.1 TWh, 2025)" + cite("bfe"), "ofRailways", mult],
      ["Leistung, im Verhältnis zu einem Kernkraftwerksblock Beznau (365 MW, Abschaltung 2032 und 2033)" + cite("bfe"), "ofBeznauUnit", mult],
      ["Energie, im Verhältnis zur Produktion von Beznau Block 1 (2.9 TWh, 2025)" + cite("bfe"), "ofBeznauUnitOutput", mult],
      ["Leistung, im Verhältnis zu Leibstadt, dem neuesten und grössten Kernkraftwerk (1'233 MW, 1984)" + cite("bfe"), "ofLeibstadt", mult],
      ["Energie, im Verhältnis zur Produktion von Leibstadt (9.6 TWh, 2025)" + cite("bfe"), "ofLeibstadtOutput", mult]
    ];
    h += '<div class="scroll"><table class="ctx"><thead><tr><th scope="col">In Schweizer Massstäben</th><th scope="col">Heute</th><th scope="col">2030</th></tr></thead><tbody>';
    rows.forEach(function (r) {
      h += '<tr><th scope="row">' + r[0] + "</th><td>" + ctxRange(ca, r[1], r[2]) + mark + "</td><td>" + ctxRange(cb, r[1], r[2]) + mark + "</td></tr>";
    });
    h += "</tbody></table></div>";

    var pMax = Math.max(rb.totalMW[1], ra.totalMW[1], S.leibstadtMW);
    var eMax = Math.max(cb[1].twhYear, ca[1].twhYear, S.leibstadtTWh);
    h += '<div class="pair charts"><div class="col"><p class="viz-l">Leistung, in MW</p>' + bars([
      { label: "Dieses Szenario, heute", value: ra.totalMW, text: range(ra.totalMW, mw), cls: "b-today" },
      { label: "Dieses Szenario, 2030", value: rb.totalMW, text: range(rb.totalMW, mw), cls: "b-future" },
      { label: "Ein Kernkraftwerksblock Beznau" + cite("bfe"), value: S.beznauUnitMW, text: int(S.beznauUnitMW), cls: "b-fix" },
      { label: "Kernkraftwerk Leibstadt" + cite("bfe"), value: S.leibstadtMW, text: int(S.leibstadtMW), cls: "b-fix" }
    ], pMax) + '</div><div class="col"><p class="viz-l">Energie, in TWh pro Jahr</p>' + bars([
      { label: "Dieses Szenario, heute", value: [ca[0].twhYear, ca[1].twhYear], text: ctxRange(ca, "twhYear", twh), cls: "b-today" },
      { label: "Dieses Szenario, 2030", value: [cb[0].twhYear, cb[1].twhYear], text: ctxRange(cb, "twhYear", twh), cls: "b-future" },
      { label: "Alle Schweizer Rechenzentren, 2024" + cite("dc"), value: S.dataCentresTWh, text: twh(S.dataCentresTWh), cls: "b-fix" },
      { label: "Stadt Zürich, 2024" + cite("zurich"), value: S.zurichTWh, text: "rund " + twh(S.zurichTWh), cls: "b-fix" },
      { label: "Alle Schweizer Bahnen, 2025" + cite("bfe"), value: S.railwaysTWh, text: twh(S.railwaysTWh), cls: "b-fix" },
      { label: "Produktion Beznau Block 1, 2025" + cite("bfe"), value: S.beznauUnitTWh, text: twh(S.beznauUnitTWh), cls: "b-fix" },
      { label: "Produktion Leibstadt, 2025" + cite("bfe"), value: S.leibstadtTWh, text: twh(S.leibstadtTWh), cls: "b-fix" }
    ], eMax) + "</div></div>";
    return h;
  }

  // ---- Fixed facts -------------------------------------------------------

  function tputText(t) {
    if (t.kind === "estimate") return int(t.tps[0]) + " bis " + int(t.tps[1]) + " (unsere Schätzung, nicht gemessen)";
    if (t.kind === "below-target") return t.tps[0] + "* (gemessen bei " + t.at + " Tok/s pro Nutzendem)";
    if (t.kind === "not-run" || !t.tps) return "Nicht gemessen**";
    return (t.tps[0] >= 10 ? int(t.tps[0]) : t.tps[0]) + (t.at !== speed ? " (gemessen bei " + t.at + " Tok/s pro Nutzendem)" : "");
  }

  function factsHtml() {
    var h = '<div class="scroll"><table class="facts"><thead><tr><th scope="col">System</th><th scope="col">Beschleuniger</th><th scope="col">Leistung pro System</th><th scope="col">Hier verwendet</th><th scope="col">Preisspanne pro System</th>' +
      '<th scope="col">Kimi K3.1 Pro, Ausgabe-Tok/s pro Chip</th><th scope="col">DeepSeek V4.1 Flash, Ausgabe-Tok/s pro Chip</th></tr></thead><tbody>';
    M.SYSTEMS.forEach(function (s) {
      h += '<tr><th scope="row">' + esc(s.label) + " " + unitName(s.unit, false) + "</th><td>" + s.gpus + "</td><td>" + powerTextDe(s.powerText) + "</td><td>" + s.powerKw + " kW</td><td>" +
        unitCost(s.costM[0]) + " bis " + unitCost(s.costM[1]) + "</td><td>" + tputText(M.tputAt(s, "kimi", speed)) + "</td><td>" + tputText(M.tputAt(s, "flash", speed)) + "</td></tr>";
    });
    return h + "</tbody></table></div>";
  }

  // Simple Today vs 2030 comparison plot for the conclusion (power in GW,
  // annual energy/electricity, and hardware cost) with Swiss references,
  // following the selected system and model.
  function conclusionChartHtml(a, b) {
    var S = M.SWISS;
    var sys = M.SYSTEMS[ref.sys], mod = M.MODELS[ref.model];
    var ra = refRow(a), rb = refRow(b);
    if (!ra.totalMW || !rb.totalMW) {
      return '<p class="note">' + esc(sys.label) + " " + unitName(sys.unit, true) + " mit " + esc(mod.label) + " wurden auf InferenceX nicht gemessen, daher wird kein Diagramm angezeigt.</p>";
    }
    var ca = ctxPair(ra), cb = ctxPair(rb);
    var tMax = Math.max(a.monthDemand, b.monthDemand, S.swissSpeechMonthTokens, S.allBooksTokens);
    var pMax = Math.max(ra.totalMW[1], rb.totalMW[1], S.beznauUnitMW);
    var eMax = Math.max(ca[1].twhYear, cb[1].twhYear, S.zurichTWh, S.railwaysTWh);
    var hMax = Math.max(ra.hardware[1], rb.hardware[1], S.gotthardUSD);
    function books(tok) {
      var n = tok / 1e5;
      return n >= 1e9 ? fixed(n / 1e9, 1) + " Mrd. Bücher" : (n >= 1e6 ? scaled(n / 1e6) + " Mio. Bücher" : sig3(n) + " Bücher");
    }
    function speechHours(tok) {
      var h = tok / 12000;
      return h >= 1e9 ? fixed(h / 1e9, 1) + " Mrd. h Sprache" : (h >= 1e6 ? scaled(h / 1e6) + " Mio. h Sprache" : sig3(h) + " h Sprache");
    }
    return '<div class="conclusion-chart">' +
      '<p class="viz-l">Ausgabe-Tokens pro Monat (Schweizer Bedarf, in Büchern und Stunden menschlicher Sprache)</p>' +
      bars([
        { label: "Heute", value: a.monthDemand, text: tokens(a.monthDemand) + " (" + books(a.monthDemand) + ", " + speechHours(a.monthDemand) + ")", cls: "b-today" },
        { label: "2030", value: b.monthDemand, text: tokens(b.monthDemand) + " (" + books(b.monthDemand) + ", " + speechHours(b.monthDemand) + ")", cls: "b-future" },
        { label: "Gesamte Schweizer Sprache, 1 Monat" + cite("speech"), value: S.swissSpeechMonthTokens, text: "rund " + tokens(S.swissSpeechMonthTokens) + " (" + speechHours(S.swissSpeechMonthTokens) + ")", cls: "b-fix" },
        { label: "Alle je veröffentlichten Bücher" + cite("speech"), value: S.allBooksTokens, text: "rund " + tokens(S.allBooksTokens) + " (130 Mio. Bücher)", cls: "b-fix" }
      ], tMax, "short") +
      '<p class="viz-l">Benötigte Leistung, in GW (mit Kühlungszuschlag)</p>' +
      bars([
        { label: "Heute", value: ra.totalMW, text: range(ra.totalMW, gw) + " (" + range(ra.totalMW, mw) + " MW)", cls: "b-today" },
        { label: "2030", value: rb.totalMW, text: range(rb.totalMW, gw) + " (" + range(rb.totalMW, mw) + " MW)", cls: "b-future" },
        { label: "Ein Kernkraftwerksblock Beznau" + cite("bfe"), value: S.beznauUnitMW, text: gw(S.beznauUnitMW) + " (" + int(S.beznauUnitMW) + " MW)", cls: "b-fix" }
      ], pMax, "short") +
      '<p class="viz-l">Strom pro Jahr, in TWh (24/7 Volllast, mit jährlichen Kosten)</p>' +
      bars([
        { label: "Heute", value: [ca[0].twhYear, ca[1].twhYear], text: ctxRange(ca, "twhYear", twh) + " TWh (" + range(ra.elecYear, chf) + " / Jahr)", cls: "b-today" },
        { label: "2030", value: [cb[0].twhYear, cb[1].twhYear], text: ctxRange(cb, "twhYear", twh) + " TWh (" + range(rb.elecYear, chf) + " / Jahr)", cls: "b-future" },
        { label: "Stadt Zürich, 2024" + cite("zurich"), value: S.zurichTWh, text: "rund " + twh(S.zurichTWh) + " TWh", cls: "b-fix" },
        { label: "Alle Schweizer Bahnen, 2025" + cite("bfe"), value: S.railwaysTWh, text: twh(S.railwaysTWh) + " TWh", cls: "b-fix" }
      ], eMax, "short") +
      '<p class="viz-l">Hardware-Kaufkosten, in USD (nur ' + unitName(sys.unit, true) + ")</p>" +
      bars([
        { label: "Heute", value: ra.hardware, text: range(ra.hardware, usd), cls: "b-today" },
        { label: "2030", value: rb.hardware, text: range(rb.hardware, usd), cls: "b-future" },
        { label: "Gotthard-Basistunnel" + cite("gotthard"), value: S.gotthardUSD, text: "rund " + usd(S.gotthardUSD) + " (CHF 12.2 Mrd.)", cls: "b-fix" }
      ], hMax, "short") +
      '<p class="note">' + esc(sys.label) + " " + unitName(sys.unit, true) + " für ein Modell der Grösse von " + esc(mod.label) + " bei " + a.speed + ' Tokens pro Sekunde und Nutzendem (ändern in <a href="#machines">Schritt 4</a>). Graue Balken sind Schweizer Vergleichswerte.</p></div>';
  }

  // The practical conclusion: follows the selected system and model from step 4.
  function conclusionHtml(a, b) {
    var sys = M.SYSTEMS[ref.sys], mod = M.MODELS[ref.model];
    var ra = refRow(a), rb = refRow(b);
    var firstPara;
    if (!ra.totalMW || !rb.totalMW) {
      firstPara = "<p><strong>Was es braucht, um den Schweizer Bedarf zu decken.</strong> " + esc(sys.label) + " " + unitName(sys.unit, true) + " für ein Modell der Grösse von " + esc(mod.label) +
        ' wurden auf InferenceX nicht gemessen. Wählen Sie in <a href="#machines">Schritt 4</a> ein anderes System oder Modell, um hier die Hardware- und Energiezahlen zu sehen.</p>';
    } else {
      var cb = M.context(rb.totalMW[1]);
      function units(r) { return "rund " + range(r.systems, sig3) + " " + unitName(sys.unit, !(r.systems[1] === 1)); }
      function span(pair, f) { var x = f(pair[0]), y = f(pair[1]); return x === y ? "rund " + x : "zwischen rund " + x + " und " + y; }
      var zurichPhrase = cb.ofZurich < 0.9995
        ? pct(cb.ofZurich) + " des Stromverbrauchs der Stadt Zürich"
        : mult(cb.ofZurich) + " so viel wie der Stromverbrauch der Stadt Zürich";
      var beznauPhrase = cb.ofBeznauUnit < 0.9995
        ? pct(cb.ofBeznauUnit) + " eines Kernkraftwerksblocks Beznau"
        : mult(cb.ofBeznauUnit) + " so viel wie ein Kernkraftwerksblock Beznau";
      firstPara = "<p><strong>Was es braucht, um den Schweizer Bedarf zu decken.</strong> Um 2030 in der Schweiz ein Modell der Grösse von " + esc(mod.label) + " auf " + esc(sys.label) + " " + unitName(sys.unit, true) + " zu betreiben, bräuchte das Land " +
        units(rb) + " (" + range(rb.totalMW, gw) + " mit Kühlung, gegenüber " + units(ra) + " und " + range(ra.totalMW, mw) + " MW heute). " +
        "Bei ganzjähriger Volllast verbraucht das rund " + twh(cb.twhYear) + " TWh Strom, ungefähr " + zurichPhrase + " (und " + beznauPhrase + "). Die " + unitName(sys.unit, true) + " allein kosten 2030 " +
        span(rb.hardware, usd) + " (gegenüber " + span(ra.hardware, usd) + " heute), plus " + range(rb.elecYear, chf) + " pro Jahr für Strom bei Volllast. Das deckt allein den Schweizer Bedarf; Kapazitäten darüber hinaus (oder nachts ins Ausland verkaufte Reserven) machen die Schweiz zu einem Netto-Token-Exporteur.</p>";
    }
    return firstPara +
      "<p><strong>Tokens pro Monat und ihr Wert.</strong> Unter diesen Annahmen verbraucht die Schweiz heute rund " + tokens(a.monthDemand) + " Ausgabe-Tokens pro Monat und 2030 rund " +
      tokens(b.monthDemand) + ". Lässt man dieselbe Hardware 30 Tage lang rund um die Uhr laufen, könnte sie heute bis zu " + tokens(a.monthCapacity) + " Tokens pro Monat erzeugen und 2030 bis zu " +
      tokens(b.monthCapacity) + ". Wie viel diese Tokens wert sind, lässt sich kaum schätzen, denn das hängt davon ab, welche Arbeit sie leisten, wie sich die Token-Preise entwickeln und wie viel dieser Wertschöpfung in der Schweiz bleibt.</p>" +
      "<p><strong>Freie Kapazität in der Nacht.</strong> Weil die Hardware auf den Schweizer Arbeitstag ausgelegt ist, wird heute im Schnitt nur rund " +
      pct(a.utilisation) + " davon genutzt und 2030 " + pct(b.utilisation) + ". Die übrigen " + pct(1 - a.utilisation) + " beziehungsweise " + pct(1 - b.utilisation) +
      " stehen vor allem abends und nachts frei. Schweizer Batch- und Hintergrund-Agentenarbeit in diese Stunden zu verlegen, ist die einfachste Nutzung dafür. Andere Zeitzonen wie Japan, Südkorea oder Kalifornien zu bedienen, ist eine weitere Option, doch hohe Schweizer Strompreise und Datenschutzregeln erschweren reine Nachtexporte.</p>";
  }

  // Output tokens per kWh of system power, for the appendix.
  function efficiencyHtml() {
    function cell(s, key) {
      var t = M.tputAt(s, key, speed);
      if (!t.tps) return "Nicht gemessen" + MARK[t.kind];
      var v = t.tps.map(function (x) { return x * s.gpus / s.powerKw * 3600; });
      function f(x) { return x >= 1e6 ? fixed(x / 1e6, x >= 1e7 ? 0 : 1) + " Millionen" : int(Math.round(x / 100) * 100); }
      return (v[0] === v[1] ? f(v[0]) : f(v[0]) + " bis " + f(v[1])) + MARK[t.kind];
    }
    var h = '<div class="scroll"><table class="facts eff"><thead><tr><th scope="col">Ausgabe-Tokens pro kWh, bei ' + speed + " Tokens pro Sekunde und Nutzendem</th>" +
      '<th scope="col">Grosses Modell (Kimi K3.1 Pro)</th><th scope="col">Mittelgrosses Modell (DeepSeek V4.1 Flash)</th></tr></thead><tbody>';
    M.SYSTEMS.forEach(function (s) {
      h += '<tr><th scope="row">' + esc(s.label) + " " + unitName(s.unit, false) + "</th><td>" + cell(s, "kimi") + "</td><td>" + cell(s, "flash") + "</td></tr>";
    });
    return h + "</tbody></table></div>" +
      '<p class="note">Neuestes System zuerst. Nur die Leistung der Systeme, ohne Zuschlag. Markierungen wie in Schritt 4: (Schätzung) ist unsere eigene Schätzung, * erreicht die Geschwindigkeit nicht, ** wurde nicht gemessen.</p>';
  }

  // Ballpark all-in price per 1M output tokens for the selected system and model
  // (4-year hardware depreciation, +40% for facility/network/storage/ops,
  // 24/7 electricity at 2030 price, 0.85 CHF/USD, and 30% gross margin).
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
    return "<p><strong>Grober Richtpreis pro 1 Million Ausgabe-Tokens (" + esc(sys.label) + " mit " + esc(mod.label) + ").</strong> " +
      "Bei 4 Jahren Hardware-Abschreibung (Mittelwert des Preises), 40% Zuschlag für Rechenzentrumsbau, Netzwerk, Speicher und Betrieb sowie Strom zu 2030er Preisen (umgerechnet zu CHF 0.85 pro USD) " +
      "liegen die Kostendeckungskosten bei rund " + p(beFull) + " pro Million Ausgabe-Tokens bei voller 24/7-Auslastung und bei rund " + p(beUtil) + " bei " + pct(b.utilisation) + " Auslastung (nur Schweizer Arbeitszeiten). " +
      "Mit einer Betreibermarge von 30% ergibt sich ein Verkaufspreis von grob " + p(priceFull) + " bis " + p(priceUtil) + " pro Million Ausgabe-Tokens (einschliesslich Eingabe-Tokens, da alle Prefill-Chips mitgezählt werden).</p>";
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
      { title: "Leistung, mit Zuschlag", f: function (r) { return r.totalMW ? range(r.totalMW, mw) + " MW" : "Nicht gemessen"; } },
      { title: "Energie pro Jahr", f: function (r) { return r.totalMW ? ctxRange(ctxPair(r), "twhYear", function (v) { return v > 0 && v < 0.005 ? "<0.01" : twh(v); }) + " TWh" : "Nicht gemessen"; } }
    ], false));
    setText("cost-table-h", "Kosten zur Deckung des geschätzten nationalen Bedarfs (" + tokens(a.total) + " Tokens/Tag heute, " + tokens(b.total) + " im Jahr 2030), nach System");
    setHtml("cost-table", fullTable(a, b, [COL_SYSTEMS,
      { title: "Hardware, einmalig", f: function (r) { return r.hardware ? range(r.hardware, usd) : "Nicht gemessen"; } },
      { title: "Strom pro Jahr", f: function (r) { return r.elecYear ? range(r.elecYear, chf) : "Nicht gemessen"; } }
    ], false));
    setHtml("token-price-note", tokenPriceNoteHtml(b));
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
      pop.innerHTML = '<div class="cite-pop-h">Quelle ' + esc(num) + '</div><div class="cite-pop-b">' + ref.innerHTML + "</div>";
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
