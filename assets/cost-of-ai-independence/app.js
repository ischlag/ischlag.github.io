/* Token importer: page logic. Needs model.js loaded first (global TokenModel). */
(function () {
  "use strict";

  var M = window.TokenModel;
  var SCENARIOS = [
    { key: "today", label: "Today", defaults: M.defaultsToday },
    { key: "future", label: "2030", defaults: M.defaults2030 }
  ];
  var state = {};
  var DEFAULTS = {};
  SCENARIOS.forEach(function (sc) { state[sc.key] = sc.defaults(); DEFAULTS[sc.key] = sc.defaults(); });

  // Reference system and model for the summary, power and cost steps.
  var ref = { sys: 0, model: 0 };

  // ---- Number formatting -------------------------------------------------

  function commas(s) {
    var parts = String(s).split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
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
    if (v >= 1e12) return fixed(v / 1e12, 2) + " trillion";
    if (v >= 1e9) return scaled(v / 1e9) + " billion";
    if (v >= 1e6) return scaled(v / 1e6) + " million";
    return sig3(v);
  }
  function people(v) {
    if (v >= 1e6) return fixed(v / 1e6, 2) + " million";
    return sig3(v);
  }
  function rate(v) {
    if (v >= 1e9) return fixed(v / 1e9, 2) + "B tok/s";
    if (v >= 1e6) return fixed(v / 1e6, 2) + "M tok/s";
    return sig3(v) + " tok/s";
  }
  function money(prefix, v) {
    if (v >= 1e12) return prefix + fixed(v / 1e12, 2) + "T";
    if (v >= 1e9) return prefix + fixed(v / 1e9, 1) + "B";
    if (v >= 1e7) return prefix + int(v / 1e6) + "M";
    if (v >= 1e6) return prefix + fixed(v / 1e6, 1) + "M";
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
    return (v < 0.995 ? fixed(v, 2) : (v < 9.95 ? fixed(v, 1) : int(v))) + "%";
  }
  // A ratio as "34%" below one and "1.6 times" above.
  function mult(r) { return r < 0.9995 ? pct(r) : (r < 9.95 ? fixed(r, 1) : int(r)) + " times"; }
  // Cost of one system, given in million USD: "$5M", "$6.5M", "$0.40M".
  function unitCost(m) { return "$" + (m >= 1 ? String(m) : m.toFixed(2)) + "M"; }
  function range(pair, f) {
    var a = f(pair[0]), b = f(pair[1]);
    return a === b ? a : a + " to " + b;
  }
  function plain(v) { return String(Math.round(v * 10) / 10); }
  // Value shown in an input field: enough decimals for small values such as 0.19.
  function val(v) { return String(v >= 100 ? Math.round(v * 10) / 10 : Math.round(v * 1000) / 1000); }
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
    return '<details class="why-box"><summary>Why?</summary><p class="ctl-why">' + t + "</p></details>";
  }

  // A labelled number field, with a slider when o.smax is given.
  function ctl(sc, field, label, value, o) {
    var id = sc + "-" + field;
    var common = ' data-scenario="' + sc + '" data-field="' + field + '"';
    var h = '<div class="ctl' + (o.strong ? " ctl-strong" : "") + '"><label for="' + id + '">' + label + "</label>" +
      why(sc, field) + '<div class="ctl-in">';
    if (o.smax !== undefined) {
      h += '<input type="range" id="' + id + '-r"' + common + ' min="' + (o.smin || 0) + '" max="' + o.smax +
        '" step="' + (o.sstep || o.step) + '" value="' + val(value) + '" aria-label="' + esc(label) + ', slider">';
    }
    h += '<span class="num">' + (o.pre ? '<span class="unit">' + o.pre + "</span>" : "") +
      '<input type="number" inputmode="decimal" id="' + id + '"' + common +
      ' min="' + (o.min || 0) + '"' + (o.max !== undefined ? ' max="' + o.max + '"' : "") +
      ' step="' + o.step + '" value="' + val(value) + '"' + (o.wide ? ' class="wide"' : "") + ">" +
      (o.unit ? '<span class="unit">' + o.unit + "</span>" : "") + "</span>" +
      '<button type="button" class="ctl-reset" data-scenario="' + sc + '" data-reset-field="' + field +
      '" title="Reset to default (' + val(defaultField(sc, field)) + (o.unit ? " " + o.unit : "") +
      ')" aria-label="Reset to default (' + val(defaultField(sc, field)) + ')" hidden>&#8634;</button></div></div>';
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
    return '<div class="tier"><h4 class="tier-h">How many people are in each tier?</h4>' +
      '<p class="tier-p">Set the share of each tier. Whoever is left over has no significant use.</p>' +
      ctl(sc, "shareChat", "Chat users", s.shareChat, { max: 100, step: 0.1, unit: "%", smax: 100, sstep: 0.5, strong: true }) +
      derived(sc, "n-chat") +
      ctl(sc, "shareAgent", "Agent users", s.shareAgent, { max: 100, step: 0.1, unit: "%", smax: 50, sstep: 0.5, strong: true }) +
      derived(sc, "n-agent") +
      ctl(sc, "sharePower", "Power agent users", s.sharePower, { max: 100, step: 0.1, unit: "%", smax: 20, sstep: 0.1, strong: true }) +
      derived(sc, "n-power") +
      derived(sc, "none") + "</div>" +

      '<div class="tier">' + tierHead("t-chat", "How much does a chat user use AI?", "Asks a chat assistant and works with its answers.") +
      ctl(sc, "chatMinutes", "Time spent interacting", s.chatMinutes, { step: 1, unit: "min a day", smax: 240, sstep: 5 }) +
      ctl(sc, "chatTokHour", "Model output per hour of interaction", s.chatTokHour, { step: 500, unit: "tokens", wide: true }) +
      derived(sc, "chat") + "</div>" +

      '<div class="tier"><h4 class="tier-h">How many tokens does an agent produce per hour?</h4>' +
      '<p class="tier-p">One agent running for one hour, waiting for tools and for the person included.</p>' +
      ctl(sc, "agentTokHour", "Output tokens per agent-hour", s.agentTokHour, { step: 1000, unit: "tokens", smax: 108000, sstep: 1000, wide: true }) +
      derived(sc, "agent-hour") + "</div>" +

      '<div class="tier">' + tierHead("t-agent", "How much does an agent user use AI?", "Has an AI agent running in the background for part of the day.") +
      ctl(sc, "agentHours", "Hours a day the agents run", s.agentHours, { max: 24, step: 0.5, unit: "hours a day", smax: 12, sstep: 0.5 }) +
      ctl(sc, "agentParallel", "Agents running at once, on average", s.agentParallel, { step: 0.1, unit: "agents", smax: 10, sstep: 0.5 }) +
      derived(sc, "agent") + "</div>" +

      '<div class="tier">' + tierHead("t-power", "How much does a power agent user use AI?", "Mostly software engineers who direct several agents all day.") +
      ctl(sc, "powerHours", "Hours a day the agents run", s.powerHours, { max: 24, step: 0.5, unit: "hours a day", smax: 12, sstep: 0.5 }) +
      ctl(sc, "powerParallel", "Agents running at once, on average", s.powerParallel, { step: 0.1, unit: "agents", smax: 10, sstep: 0.5 }) +
      derived(sc, "power") + "</div>" +

      '<p class="reset"><button type="button" data-scenario="' + sc + '" data-reset="1">Reset all ' +
      (sc === "today" ? "of today's" : "2030") + " inputs</button></p>";
  }

  function agentControls(sc) {
    var s = state[sc];
    var h = '<div class="tier"><h4 class="tier-h">Share of companies running always-on agents</h4>' + why(sc, "coShare");
    M.SIZE_CLASSES.forEach(function (c) {
      h += ctl(sc, "co-" + c.key, esc(c.label) + " employed", s.coShare[c.key], { max: 100, step: 1, unit: "%", smax: 100, sstep: 1 }) +
        derived(sc, "co-" + c.key);
    });
    h += "</div>";
    h += '<div class="tier"><h4 class="tier-h">How many always-on agents, and how much do they work?</h4>' +
      ctl(sc, "agentsPer100", "Always-on agents per 100 employees", s.agentsPer100, { step: 1, unit: "agents", smax: 100, sstep: 1 }) +
      '<p class="derived">At least one agent per company that runs them.</p>' +
      ctl(sc, "alwaysOnHours", "Hours a day an always-on agent works", s.alwaysOnHours, { max: 24, step: 0.5, unit: "hours a day", smax: 24, sstep: 0.5 }) +
      derived(sc, "agent-equiv") + "</div>";
    return h;
  }

  function overheadControls(sc) {
    return '<div class="tier">' +
      ctl(sc, "overhead", "Overhead for cooling and the building", state[sc].overhead, { min: 0, max: 200, step: 1, unit: "%", smax: 60, sstep: 1 }) +
      "</div>";
  }

  function costControls(sc) {
    return '<div class="tier">' +
      ctl(sc, "price", "Electricity price", state[sc].price, { step: 0.01, pre: "CHF", unit: "per kWh", smax: 0.5, sstep: 0.01 }) +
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
    var h = '<p class="speed-l" id="speed-l">Speed for each chat or agent, in output tokens per second</p>' +
      '<div class="speed-pick" role="group" aria-labelledby="speed-l">';
    M.SPEEDS.forEach(function (v) {
      h += '<button type="button" data-speed="' + v + '" aria-pressed="' + (v === speed ? "true" : "false") + '">' + v +
        (v === M.DEFAULT_SPEED ? " (default)" : "") + "</button>";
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
        var name = M.MODELS[j].label + " on " + sys.label.replace(/ (NVL72|8-GPU)$/, "");
        if (row.kind === "estimate") est.push(int(row.tps[0]) + " to " + int(row.tps[1]));
        else if (row.kind === "below-target") fail.push(name + " (fastest measured point: " + row.at + ", with " + row.tps[0] + " output tokens per second per chip)");
        else if (row.kind === "not-run") notRun.push(name);
        else if (row.at !== r.speed) above.push(name + " at " + row.at);
      });
    });
    function list(a) { return a.length > 1 ? a.slice(0, -1).join(", ") + ", and " + a[a.length - 1] : a[0]; }
    var h = "";
    if (est.length) h += "<p><strong>(estimate)</strong> InferenceX has no result for DeepSeek V4.1 Flash on Vera Rubin. The range is our own estimate of " + est[0] +
      " output tokens per second per chip. We derive it from " +
      'a vLLM measurement on one Vera Rubin rack, published on 12 November 2026' + citeVllm() + ". The measurement counts all tokens. Converted to output tokens, it gives" +
      ' about 12,400 per chip at 387 tokens per second per user and about 18,800 at peak. All speeds offered here are slower than 387, so we use the same range for all of them.</p>';
    if (fail.length) h += "<p><strong>*</strong> These systems do not reach " + r.speed + " tokens per second per user in any InferenceX result: " + list(fail) +
      ". The row shows what the throughput at that point would imply. The system cannot serve the model at the chosen speed.</p>";
    if (notRun.length) h += "<p><strong>**</strong> Not measured on InferenceX: " + list(notRun) + ". No figure is shown.</p>";
    if (above.length) h += "<p>For some systems, InferenceX has no result as slow as " + r.speed + " tokens per second per user. We then use the slowest result that exists: " + list(above) +
      ". All other values are interpolated between the two neighbouring InferenceX results.</p>";
    else h += "<p>All values are interpolated between the two neighbouring InferenceX results.</p>";
    return h;
  }

  function refSelects() {
    var h = '<div class="ref-pick"><div class="ctl"><label for="ref-system">System</label><select id="ref-system">';
    M.SYSTEMS.forEach(function (s, i) {
      h += '<option value="' + i + '"' + (i === ref.sys ? " selected" : "") + ">" + esc(s.label) + " " + s.unit + "</option>";
    });
    h += '</select></div><div class="ctl"><label for="ref-model">Model served</label><select id="ref-model">';
    M.MODELS.forEach(function (m, i) {
      h += '<option value="' + i + '"' + (i === ref.model ? " selected" : "") + ">" + esc(m.label) +
        (i === 0 ? " (large)" : " (medium)") + "</option>";
    });
    return h + '</select></div><p class="ref-note">The comparison below and the conclusion depend on this selection.</p></div>';
  }

  // ---- Step outputs ------------------------------------------------------

  var TIER_CLS = { none: "t-none", chat: "t-chat", agent: "t-agent", power: "t-power" };

  function updateDerived(sc, r) {
    var t = r.tiers;
    setText(sc + "-d-none", "No significant use: the remaining " + plain(t[0].share) + "%, " + people(t[0].people) + " people.");
    ["chat", "agent", "power"].forEach(function (k, i) {
      var x = t[i + 1];
      setText(sc + "-d-n-" + k, people(x.people) + " people");
      var inp = r.input, how;
      if (k === "chat") {
        how = plain(inp.chatMinutes) + " minutes × " + int(inp.chatTokHour) + " tokens per hour";
      } else {
        var hrs = k === "agent" ? inp.agentHours : inp.powerHours, par = k === "agent" ? inp.agentParallel : inp.powerParallel;
        how = plain(hrs) + " hours × " + plain(par) + (par === 1 ? " agent × " : " agents × ") + int(inp.agentTokHour) + " tokens per agent-hour";
      }
      setText(sc + "-d-" + k, how + " = " + sig3(x.perPerson) + " output tokens a day per person");
    });
    r.classes.forEach(function (c) {
      var per = plain(c.perCompany);
      setText(sc + "-d-co-" + c.key, int(c.companiesRunning) + " of " + int(c.companies) + " companies, " +
        per + (per === "1" ? " agent" : " agents") + " each on average: " + int(c.agents) + " agents");
    });
    setText(sc + "-d-agent-equiv", plain(r.input.alwaysOnHours) + " hours × " + int(r.input.agentTokHour) + " tokens per agent-hour = " + sig3(r.input.tokensPerAgent) + " output tokens a day per agent");
    var maxPerHour = r.speed * 3600;
    setText(sc + "-d-agent-hour", plain(r.agentHourTokens / maxPerHour * 100) + "% of the " + int(maxPerHour) + " tokens an agent would produce in an hour at " + r.speed + " tokens per second without pause");
  }

  function peopleOut(r) {
    var used = r.tiers.slice(1);
    var h = figure("Human-driven output tokens per day", tokens(r.human));
    h += '<p class="viz-l">People, by tier</p>' + stack(r.tiers.map(function (t) {
      return { cls: TIER_CLS[t.key], frac: t.share / 100 };
    }));
    h += '<p class="viz-l">Tokens, by tier</p>' + stack(used.map(function (t) {
      return { cls: TIER_CLS[t.key], frac: r.human > 0 ? t.tokens / r.human : 0 };
    }));
    h += '<div class="scroll"><table class="mini"><thead><tr><th scope="col">Tier</th><th scope="col">People</th><th scope="col">Tokens per day</th></tr></thead><tbody>';
    r.tiers.forEach(function (t) {
      h += '<tr><th scope="row"><span class="sw ' + TIER_CLS[t.key] + '" aria-hidden="true"></span>' + esc(t.label) + "</th>" +
        "<td>" + plain(t.share) + "%</td>" +
        "<td>" + (t.key === "none" ? "0" : tokens(t.tokens) + " (" + pct(r.human > 0 ? t.tokens / r.human : 0) + ")") + "</td></tr>";
    });
    return h + "</tbody></table></div>";
  }

  function agentsOut(r, max) {
    return '<div class="figs">' + figure("Always-on agents", sig3(r.agents)) +
      figure("Their output tokens per day", tokens(r.alwaysOn)) + "</div>" +
      '<p class="note">Across all 5.41 million employed people, that is ' + fixed(r.agents / M.EMPLOYED * 100, 1) + " always-on agents per 100 employed (market-economy enterprises only; public sector not counted).</p>" +
      '<p class="viz-l">Agents, by company size</p>' +
      bars(r.classes.map(function (c) {
        return { label: esc(c.label), value: c.agents, text: int(c.agents), cls: "b-always" };
      }), max);
  }

  function dayOut(a, b) {
    var max = Math.max(a.total, b.total);
    function col(label, r) {
      return '<div class="col"><h3 class="col-h">' + label + "</h3>" +
        '<div class="figs">' + figure("Output tokens per working day", tokens(r.total)) +
        figure("Output tokens per month", tokens(r.monthDemand), "about 21.7 working days + 30 days always-on") +
        figure("Per employed person, per day", sig3(r.perEmployed)) + "</div></div>";
    }
    function row(label, r) {
      var w = max > 0 ? r.total / max : 0;
      return '<div class="bar-row"><span class="bar-l">' + label + '</span><span class="bar-t" aria-hidden="true">' +
        '<span class="stack in" style="width:' + (w * 100).toFixed(3) + '%">' +
        ["chat", "agent", "power"].map(function (k, i) {
          return '<span class="seg t-' + k + '" style="width:' + (r.total > 0 ? r.tiers[i + 1].tokens / r.total * 100 : 0).toFixed(3) + '%"></span>';
        }).join("") +
        '<span class="seg k-always" style="width:' + (r.total > 0 ? r.alwaysOn / r.total * 100 : 0).toFixed(3) + '%"></span>' +
        '</span></span><span class="bar-v">' + tokens(r.human) + " human-driven, " + tokens(r.alwaysOn) + " always-on</span></div>";
    }
    var times = a.total > 0 ? b.total / a.total : 0;
    return '<div class="pair">' + col("Today", a) + col("2030", b) + "</div>" +
      '<div class="bars wide-v">' + row("Today", a) + row("2030", b) + "</div>" +
      '<p class="note"><span class="sw t-chat" aria-hidden="true"></span>Chat users ' +
      '<span class="sw t-agent" aria-hidden="true"></span>Agent users ' +
      '<span class="sw t-power" aria-hidden="true"></span>Power agent users ' +
      '<span class="sw k-always" aria-hidden="true"></span>Always-on agents. ' +
      "The 2030 total is " + (times < 9.95 ? fixed(times, 1) : int(times)) + " times today's.</p>";
  }

  function busyOut(r) {
    var per = r.agentHourTokens / 3600;
    var parts = [
      { cls: "t-chat", label: "Chat users", v: r.humanRate - (r.running.agent + r.running.power) * per },
      { cls: "t-agent", label: "Agent users", v: r.running.agent * per },
      { cls: "t-power", label: "Power agent users", v: r.running.power * per },
      { cls: "k-always", label: "Always-on agents", v: r.alwaysOnRate }
    ];
    parts.forEach(function (p) { p.frac = r.rate > 0 ? Math.max(0, p.v) / r.rate : 0; });
    return '<div class="figs">' + figure("Chats and agents running at once", sig3(r.sessions)) +
      figure("Peak token rate", rate(r.rate)) +
      figure("Average use of the capacity", pct(r.utilisation)) + "</div>" +
      '<p class="note">Running at once during the working day: ' + sig3(r.running.chat) + " chats, " +
      sig3(r.running.agent + r.running.power) + " agents of agent users and power agent users, and " +
      sig3(r.running.alwaysOn) + " always-on agents.</p>" +
      '<p class="viz-l">Where the peak rate comes from</p>' +
      stack(parts) +
      '<p class="note">' + parts.map(function (p) {
        return '<span class="sw ' + p.cls + '" aria-hidden="true"></span>' + p.label + " " + pct(p.frac);
      }).join(" ") + "</p>";
  }

  // ---- Systems -----------------------------------------------------------

  var MARK = { "measured": "", "estimate": " (estimate)", "below-target": "*", "not-run": "**" };

  function countText(row) { return row.systems ? range(row.systems, int) + MARK[row.kind] : "Not measured" + MARK[row.kind]; }
  function unitWord(sys, row) { return sys.unit + (row.systems && row.systems[1] === 1 ? "" : "s"); }
  function modelTitle(j) {
    var m = M.MODELS[j];
    return (j === 0 ? "Large model: " : "Medium model: ") + esc(m.label) + " (" + m.size + ")";
  }

  // Dumbbell chart on a log scale, built as a table so the numbers are
  // readable as text and the marks are only an aid.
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
        var lab = e < 3 ? String(Math.pow(10, e)) : (e < 6 ? Math.pow(10, e - 3) + "k" : (e < 9 ? Math.pow(10, e - 6) + "M" : Math.pow(10, e - 9) + "B"));
        axis += '<span class="tick-l" style="left:' + p + '%">' + lab + "</span>";
      }
    }
    var h = '<div class="scroll"><table class="chart"><thead><tr><th scope="col">System</th><th scope="col">Released</th><th scope="col">Systems needed, today</th><th scope="col">Systems needed, 2030</th>' +
      '<th scope="col" class="axis-h"><span class="axis-t">Number of systems needed (each gridline is ten times the one before)</span><span class="axis" aria-hidden="true">' + axis + "</span></th></tr></thead>";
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
        h += "<tr" + (cls.trim() ? ' class="' + cls.trim() + '"' : "") + '><th scope="row">' + esc(sys.label) + " " + sys.unit + "s</th>" +
          '<td class="n">' + yr + '</td><td class="n">' + countText(ra) + '</td><td class="n">' + countText(rb) + "</td>" +
          '<td class="trk-c"><div class="trk" aria-hidden="true">' + trk + "</div></td></tr>";
      });
      h += "</tbody>";
    });
    return h + "</table></div>" +
      '<p class="note"><span class="dot-k d-today" aria-hidden="true"></span>Today. ' +
      '<span class="dot-k d-future" aria-hidden="true"></span>2030. ' +
      "The chart shows the same numbers as the two columns to its left: 1 is one system, 10k is ten thousand, and 1M is one million.</p>";
  }

  // A table with one row per system and model. cols: [{title, f(row)}].
  // The columns are grouped under "Today" and "2030" so that every number
  // says which scenario it belongs to. markRef highlights the selected row.
  function fullTable(a, b, cols, markRef) {
    var n = cols.length;
    var h = '<div class="scroll"><table class="full"><thead><tr><th scope="col" rowspan="2">System</th><th scope="col" rowspan="2">Released</th>' +
      '<th scope="colgroup" colspan="' + n + '" class="g-today">Today</th>' +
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
        h += "<tr" + (cls.trim() ? ' class="' + cls.trim() + '"' : "") + '><th scope="row">' + esc(sys.label) + " " + sys.unit + "s" + MARK[ra.kind] +
          (sel ? ' <span class="tag">selected</span>' : "") + '</th><td class="n">' + yr + "</td>";
        [ra, rb].forEach(function (r) {
          cols.forEach(function (c, k) { h += "<td" + (k === 0 ? ' class="g-first"' : "") + ">" + c.f(r) + "</td>"; });
        });
        h += "</tr>";
      });
      h += "</tbody>";
    });
    return h + "</table></div>";
  }
  var COL_SYSTEMS = { title: "Systems", f: function (r) { return r.systems ? range(r.systems, int) : "Not measured"; } };

  function refRow(r) { return r.systems[ref.sys].rows[ref.model]; }
  function refName() {
    return esc(M.SYSTEMS[ref.sys].label) + " " + M.SYSTEMS[ref.sys].unit + "s serving " + esc(M.MODELS[ref.model].label);
  }

  function summaryHtml(a, b) {
    var sys = M.SYSTEMS[ref.sys];
    function row(label, r) {
      var rr = refRow(r);
      return '<div class="sum-row"><span class="sum-k">' + label + "</span>" +
        "<span><b>" + tokens(r.total) + '</b> <span class="lg">tokens a day</span><span class="sm">tokens/day</span></span>' +
        "<span><b>" + sig3(r.sessions) + '</b> <span class="lg">chats and agents at once</span><span class="sm">sessions</span></span>' +
        "<span><b>" + countText(rr) + "</b> " + unitWord(sys, rr) + "</span></div>";
    }
    return row("Today", a) + row("2030", b) +
      '<div class="sum-ref">' + esc(sys.label) + ", " + esc(M.MODELS[ref.model].label) + "</div>";
  }

  // ---- Power and cost for the reference ----------------------------------

  function ctxPair(row) { return [M.context(row.totalMW[0]), M.context(row.totalMW[1])]; }
  function ctxRange(pair, key, f) { return range([pair[0][key], pair[1][key]], f); }

  function powerOut(a, b) {
    var S = M.SWISS;
    var ra = refRow(a), rb = refRow(b);
    if (!ra.totalMW || !rb.totalMW) {
      return '<p class="ref-line">For ' + refName() + ': not measured on InferenceX, so no power or energy estimate is shown.</p>';
    }
    var ca = ctxPair(ra), cb = ctxPair(rb);
    var mark = MARK[ra.kind];
    function col(label, r, c) {
      return '<div class="col"><h3 class="col-h">' + label + "</h3>" + '<div class="figs">' +
        figure("Power, with overhead", range(r.totalMW, mw) + " MW" + mark) +
        figure("Energy per year", ctxRange(c, "twhYear", twh) + " TWh" + mark, range(r.energyMWh, mwh) + " MWh per day") +
        "</div></div>";
    }
    var h = '<p class="ref-line">For ' + refName() + ":</p>" +
      '<div class="pair">' + col("Today", ra, ca) + col("2030", rb, cb) + "</div>";

    var rows = [
      ["Share of Swiss final electricity consumption (58.0 TWh, 2025)" + cite("bfe"), "ofFinalConsumption", pct],
      ["Relative to all Swiss data centres (2.1 TWh, 2024)" + cite("dc"), "ofDataCentres", mult],
      ["Relative to the city of Zurich (about 2.7 TWh, 2024)" + cite("zurich"), "ofZurich", mult],
      ["Relative to all Swiss railways (3.1 TWh, 2025)" + cite("bfe"), "ofRailways", mult],
      ["Power, relative to one Beznau nuclear unit (365 MW, to be shut down in 2032 and 2033)" + cite("bfe"), "ofBeznauUnit", mult],
      ["Energy, relative to the output of Beznau unit 1 (2.9 TWh, 2025)" + cite("bfe"), "ofBeznauUnitOutput", mult],
      ["Power, relative to Leibstadt, the newest and largest nuclear plant (1,233 MW, 1984)" + cite("bfe"), "ofLeibstadt", mult],
      ["Energy, relative to the output of Leibstadt (9.6 TWh, 2025)" + cite("bfe"), "ofLeibstadtOutput", mult]
    ];
    h += '<div class="scroll"><table class="ctx"><thead><tr><th scope="col">In Swiss terms</th><th scope="col">Today</th><th scope="col">2030</th></tr></thead><tbody>';
    rows.forEach(function (r) {
      h += '<tr><th scope="row">' + r[0] + "</th><td>" + ctxRange(ca, r[1], r[2]) + mark + "</td><td>" + ctxRange(cb, r[1], r[2]) + mark + "</td></tr>";
    });
    h += "</tbody></table></div>";

    var pMax = Math.max(rb.totalMW[1], ra.totalMW[1], S.leibstadtMW);
    var eMax = Math.max(cb[1].twhYear, ca[1].twhYear, S.leibstadtTWh);
    h += '<div class="pair charts"><div class="col"><p class="viz-l">Power, in MW</p>' + bars([
      { label: "This scenario, today", value: ra.totalMW, text: range(ra.totalMW, mw), cls: "b-today" },
      { label: "This scenario, 2030", value: rb.totalMW, text: range(rb.totalMW, mw), cls: "b-future" },
      { label: "One Beznau nuclear unit" + cite("bfe"), value: S.beznauUnitMW, text: int(S.beznauUnitMW), cls: "b-fix" },
      { label: "Leibstadt nuclear plant" + cite("bfe"), value: S.leibstadtMW, text: int(S.leibstadtMW), cls: "b-fix" }
    ], pMax) + '</div><div class="col"><p class="viz-l">Energy, in TWh per year</p>' + bars([
      { label: "This scenario, today", value: [ca[0].twhYear, ca[1].twhYear], text: ctxRange(ca, "twhYear", twh), cls: "b-today" },
      { label: "This scenario, 2030", value: [cb[0].twhYear, cb[1].twhYear], text: ctxRange(cb, "twhYear", twh), cls: "b-future" },
      { label: "All Swiss data centres, 2024" + cite("dc"), value: S.dataCentresTWh, text: twh(S.dataCentresTWh), cls: "b-fix" },
      { label: "City of Zurich, 2024" + cite("zurich"), value: S.zurichTWh, text: "about " + twh(S.zurichTWh), cls: "b-fix" },
      { label: "All Swiss railways, 2025" + cite("bfe"), value: S.railwaysTWh, text: twh(S.railwaysTWh), cls: "b-fix" },
      { label: "Output of Beznau unit 1, 2025" + cite("bfe"), value: S.beznauUnitTWh, text: twh(S.beznauUnitTWh), cls: "b-fix" },
      { label: "Output of Leibstadt, 2025" + cite("bfe"), value: S.leibstadtTWh, text: twh(S.leibstadtTWh), cls: "b-fix" }
    ], eMax) + "</div></div>";
    return h;
  }

  // ---- Fixed facts -------------------------------------------------------

  function tputText(t) {
    if (t.kind === "estimate") return int(t.tps[0]) + " to " + int(t.tps[1]) + " (our estimate, not measured)";
    if (t.kind === "below-target") return t.tps[0] + "* (measured at " + t.at + " tok/s per user)";
    if (t.kind === "not-run" || !t.tps) return "Not measured**";
    return (t.tps[0] >= 10 ? int(t.tps[0]) : t.tps[0]) + (t.at !== speed ? " (measured at " + t.at + " tok/s per user)" : "");
  }

  function factsHtml() {
    var h = '<div class="scroll"><table class="facts"><thead><tr><th scope="col">System</th><th scope="col">Accelerators</th><th scope="col">Power per system</th><th scope="col">Used here</th><th scope="col">Price range per system</th>' +
      '<th scope="col">Kimi K3.1 Pro, output tok/s per chip</th><th scope="col">DeepSeek V4.1 Flash, output tok/s per chip</th></tr></thead><tbody>';
    M.SYSTEMS.forEach(function (s) {
      h += '<tr><th scope="row">' + esc(s.label) + " " + s.unit + "</th><td>" + s.gpus + "</td><td>" + s.powerText + "</td><td>" + s.powerKw + " kW</td><td>" +
        unitCost(s.costM[0]) + " to " + unitCost(s.costM[1]) + "</td><td>" + tputText(M.tputAt(s, "kimi", speed)) + "</td><td>" + tputText(M.tputAt(s, "flash", speed)) + "</td></tr>";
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
      return '<p class="note">' + esc(sys.label) + " " + sys.unit + "s serving " + esc(mod.label) + " were not measured on InferenceX, so no chart is shown.</p>";
    }
    var ca = ctxPair(ra), cb = ctxPair(rb);
    var tMax = Math.max(a.monthDemand, b.monthDemand, S.swissSpeechMonthTokens, S.allBooksTokens);
    var pMax = Math.max(ra.totalMW[1], rb.totalMW[1], S.beznauUnitMW);
    var eMax = Math.max(ca[1].twhYear, cb[1].twhYear, S.zurichTWh, S.railwaysTWh);
    var hMax = Math.max(ra.hardware[1], rb.hardware[1], S.gotthardUSD);
    function books(tok) {
      var n = tok / 1e5;
      return n >= 1e9 ? fixed(n / 1e9, 1) + "B books" : (n >= 1e6 ? scaled(n / 1e6) + "M books" : sig3(n) + " books");
    }
    function speechHours(tok) {
      var h = tok / 12000;
      return h >= 1e9 ? fixed(h / 1e9, 1) + "B h speech" : (h >= 1e6 ? scaled(h / 1e6) + "M h speech" : sig3(h) + " h speech");
    }
    return '<div class="conclusion-chart">' +
      '<p class="viz-l">Output tokens per month (Swiss demand, in books and hours of human speech)</p>' +
      bars([
        { label: "Today", value: a.monthDemand, text: tokens(a.monthDemand) + " (" + books(a.monthDemand) + ", " + speechHours(a.monthDemand) + ")", cls: "b-today" },
        { label: "2030", value: b.monthDemand, text: tokens(b.monthDemand) + " (" + books(b.monthDemand) + ", " + speechHours(b.monthDemand) + ")", cls: "b-future" },
        { label: "All Swiss speech, 1 month" + cite("speech"), value: S.swissSpeechMonthTokens, text: "about " + tokens(S.swissSpeechMonthTokens) + " (" + speechHours(S.swissSpeechMonthTokens) + ")", cls: "b-fix" },
        { label: "All books ever published" + cite("speech"), value: S.allBooksTokens, text: "about " + tokens(S.allBooksTokens) + " (130M books)", cls: "b-fix" }
      ], tMax, "short") +
      '<p class="viz-l">Power needed, in GW (with cooling overhead)</p>' +
      bars([
        { label: "Today", value: ra.totalMW, text: range(ra.totalMW, gw) + " (" + range(ra.totalMW, mw) + " MW)", cls: "b-today" },
        { label: "2030", value: rb.totalMW, text: range(rb.totalMW, gw) + " (" + range(rb.totalMW, mw) + " MW)", cls: "b-future" },
        { label: "One Beznau nuclear unit" + cite("bfe"), value: S.beznauUnitMW, text: gw(S.beznauUnitMW) + " (" + int(S.beznauUnitMW) + " MW)", cls: "b-fix" }
      ], pMax, "short") +
      '<p class="viz-l">Electricity per year, in TWh (24/7 full power, with annual cost)</p>' +
      bars([
        { label: "Today", value: [ca[0].twhYear, ca[1].twhYear], text: ctxRange(ca, "twhYear", twh) + " TWh (" + range(ra.elecYear, chf) + " / year)", cls: "b-today" },
        { label: "2030", value: [cb[0].twhYear, cb[1].twhYear], text: ctxRange(cb, "twhYear", twh) + " TWh (" + range(rb.elecYear, chf) + " / year)", cls: "b-future" },
        { label: "City of Zurich, 2024" + cite("zurich"), value: S.zurichTWh, text: "about " + twh(S.zurichTWh) + " TWh", cls: "b-fix" },
        { label: "All Swiss railways, 2025" + cite("bfe"), value: S.railwaysTWh, text: twh(S.railwaysTWh) + " TWh", cls: "b-fix" }
      ], eMax, "short") +
      '<p class="viz-l">Hardware purchase cost, in USD (' + sys.unit + 's alone)</p>' +
      bars([
        { label: "Today", value: ra.hardware, text: range(ra.hardware, usd), cls: "b-today" },
        { label: "2030", value: rb.hardware, text: range(rb.hardware, usd), cls: "b-future" },
        { label: "Gotthard Base Tunnel" + cite("gotthard"), value: S.gotthardUSD, text: "about " + usd(S.gotthardUSD) + " (CHF 12.2B)", cls: "b-fix" }
      ], hMax, "short") +
      '<p class="note">' + esc(sys.label) + " " + sys.unit + "s serving a " + esc(mod.label) + "-sized model at " + a.speed + ' tokens per second per user (change in <a href="#power">step 5</a>). Grey bars are Swiss reference values.</p></div>';
  }

  // The practical conclusion: follows the selected system and model from step 5.
  function conclusionHtml(a, b) {
    var sys = M.SYSTEMS[ref.sys], mod = M.MODELS[ref.model];
    var ra = refRow(a), rb = refRow(b);
    var firstPara;
    if (!ra.totalMW || !rb.totalMW) {
      firstPara = "<p><strong>What it takes to serve Swiss demand.</strong> " + esc(sys.label) + " " + sys.unit + "s serving a " + esc(mod.label) + "-sized model" +
        ' were not measured on InferenceX. Select another system or model in <a href="#power">step 5</a> to see the hardware and energy figures here.</p>';
    } else {
      var cb = M.context(rb.totalMW[1]);
      function units(r) { return "about " + range(r.systems, sig3) + " " + sys.unit + (r.systems[1] === 1 ? "" : "s"); }
      function span(pair, f) { var x = f(pair[0]), y = f(pair[1]); return x === y ? "about " + x : "between about " + x + " and " + y; }
      firstPara = "<p><strong>What it takes to serve Swiss demand.</strong> To serve a " + esc(mod.label) + "-sized model in Switzerland in 2030 on " + esc(sys.label) + " " + sys.unit + "s, the country would need " +
        units(rb) + " (" + range(rb.totalMW, gw) + " with cooling, up from " + units(ra) + " and " + range(ra.totalMW, mw) + " MW today). " +
        "Running at full power all year, that uses about " + twh(cb.twhYear) + " TWh of electricity, roughly " + mult(cb.ofZurich) + (cb.ofZurich < 0.9995 ? " of" : "") + " the electricity consumption of the city of Zurich (and " + mult(cb.ofBeznauUnit) +
        (cb.ofBeznauUnit < 0.9995 ? " of" : "") + " one Beznau nuclear unit). The " + sys.unit + "s alone cost " +
        span(rb.hardware, usd) + " in 2030 (versus " + span(ra.hardware, usd) + " today), plus " + range(rb.elecYear, chf) + " a year for electricity at full power. That covers Swiss demand alone; capacity built beyond this (or spare night-time capacity sold abroad) is what makes Switzerland a net token exporter.</p>";
    }
    return firstPara +
      "<p><strong>Tokens per month and their value.</strong> Under these assumptions, Switzerland uses about " + tokens(a.monthDemand) + " output tokens a month today and about " +
      tokens(b.monthDemand) + " in 2030. Running the same hardware around the clock for 30 days could produce up to " + tokens(a.monthCapacity) + " tokens a month today and " +
      tokens(b.monthCapacity) + " in 2030. What those tokens are worth is very hard to estimate, because it depends on what work they do, how token prices move, and how much of that value stays in Switzerland.</p>" +
      "<p><strong>Spare capacity at night.</strong> Because the hardware is sized for the Swiss working day, only about " +
      pct(a.utilisation) + " of it is used on average today and " + pct(b.utilisation) + " in 2030. The remaining " + pct(1 - a.utilisation) + " and " + pct(1 - b.utilisation) +
      " sits free mostly in the evening and at night. Moving Swiss batch and background agent work into those hours is the simplest use for it. Serving other time zones such as Japan, South Korea, or California is another option, though high Swiss power prices and data rules make pure night-time exports harder.</p>";
  }

  // Output tokens per kWh of system power, for the conclusion.
  function efficiencyHtml() {
    function cell(s, key) {
      var t = M.tputAt(s, key, speed);
      if (!t.tps) return "Not measured" + MARK[t.kind];
      var v = t.tps.map(function (x) { return x * s.gpus / s.powerKw * 3600; });
      function f(x) { return x >= 1e6 ? fixed(x / 1e6, x >= 1e7 ? 0 : 1) + " million" : int(Math.round(x / 100) * 100); }
      return (v[0] === v[1] ? f(v[0]) : f(v[0]) + " to " + f(v[1])) + MARK[t.kind];
    }
    var h = '<div class="scroll"><table class="facts eff"><thead><tr><th scope="col">Output tokens per kWh, at ' + speed + ' tokens per second per user</th>' +
      '<th scope="col">Large model (Kimi K3.1 Pro)</th><th scope="col">Medium model (DeepSeek V4.1 Flash)</th></tr></thead><tbody>';
    M.SYSTEMS.forEach(function (s) {
      h += '<tr><th scope="row">' + esc(s.label) + " " + s.unit + "</th><td>" + cell(s, "kimi") + "</td><td>" + cell(s, "flash") + "</td></tr>";
    });
    return h + "</tbody></table></div>" +
      '<p class="note">Newest system first. Power of the systems only, without the overhead. Marks as in step 4: (estimate) is our own estimate, * does not reach the speed, ** was not measured.</p>';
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
    return "<p><strong>Ballpark price per 1 million output tokens (" + esc(sys.label) + " serving " + esc(mod.label) + ").</strong> " +
      "Assuming 4-year hardware depreciation (midpoint price), 40% on top for data centre buildout, networking, storage, and operations, plus 2030 electricity (converted at CHF 0.85 per USD), " +
      "the break-even cost is about " + p(beFull) + " per million output tokens at full 24/7 utilisation and about " + p(beUtil) + " at " + pct(b.utilisation) + " utilisation (Swiss working hours only). " +
      "Adding a 30% operator margin puts the selling price at roughly " + p(priceFull) + " to " + p(priceUtil) + " per million output tokens (covering input tokens as well, since all prefill chips are counted).</p>";
  }

  // ---- Wiring ------------------------------------------------------------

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
      { title: "Power, with overhead", f: function (r) { return r.totalMW ? range(r.totalMW, mw) + " MW" : "Not measured"; } },
      { title: "Energy per day", f: function (r) { return r.energyMWh ? range(r.energyMWh, mwh) + " MWh" : "Not measured"; } }
    ], false));
    setText("cost-table-h", "Cost to serve the estimated national demand (" + tokens(a.total) + " tokens/day today, " + tokens(b.total) + " in 2030), by system");
    setHtml("cost-table", fullTable(a, b, [COL_SYSTEMS,
      { title: "Hardware, bought once", f: function (r) { return r.hardware ? range(r.hardware, usd) : "Not measured"; } },
      { title: "Electricity per year", f: function (r) { return r.elecYear ? range(r.elecYear, chf) : "Not measured"; } }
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
    var v = parseFloat(t.value);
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
    }
    var twin = twinOf(t);
    if (e.type === "change") {
      // On leaving the field, show the value the model actually uses.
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
      pop.innerHTML = '<div class="cite-pop-h">Reference ' + esc(num) + '</div><div class="cite-pop-b">' + ref.innerHTML + "</div>";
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
