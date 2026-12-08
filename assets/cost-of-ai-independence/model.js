/*
 * Token importer: demand and systems model.
 * Pure computation, no DOM. Works as a classic browser script (global
 * TokenModel) and from node (module.exports).
 * Every constant comes from ../README.md and ../SOURCES.md.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.TokenModel = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // ---- Fixed facts -------------------------------------------------------

  // SOURCES.md section 5c: employed people in Switzerland, Q2 2026.
  var EMPLOYED = 5406000;

  // SOURCES.md section 5d: market-economy enterprises and employed, 2024 (STATENT).
  var SIZE_CLASSES = [
    { key: "micro", label: "Micro (1 to 9)", companies: 567551, employed: 1192931 },
    { key: "small", label: "Small (10 to 49)", companies: 52618, employed: 1016914 },
    { key: "medium", label: "Medium (50 to 249)", companies: 9806, employed: 980233 },
    { key: "large", label: "Large (250 and more)", companies: 1837, employed: 1647122 }
  ];

  var MODELS = [
    { key: "kimi", label: "Kimi K3.1 Pro", size: "2.8T total, 104B active" },
    { key: "muse", label: "Muse Spark Open", size: "816B total, 42B active" },
    { key: "flash", label: "DeepSeek V4.1 Flash", size: "552B total, 16B active" }
  ];

  /*
   * Systems. GPUs: SOURCES.md section 3. Power range and the mid-point used
   * for the calculation: section 4. Hardware cost range in million USD:
   * section 5. Throughput is output tok/s per chip at 100 tok/s per user
   * (README "Serving requirement and systems needed", values as listed in
   * the first version of that table).
   *
   * Throughput entry:
   *   tps      [low, high] output tok/s per chip (equal for a measured point)
   *   kind     "measured" | "estimate" | "below-target" | "not-run"
   *   at       tok/s per user of the point used (100 = interpolated to 100)
   */
  var SYSTEMS = [
    {
      key: "vr", label: "Vera Rubin NVL72", unit: "rack", gpus: 72, year: 2026,
      powerText: "190 to 230 kW", powerKw: 210, costM: [7, 9],
      tput: {
        kimi: { tps: [531, 531], kind: "measured", at: 100 },
        muse: { tps: [1174, 1174], kind: "measured", at: 120 },
        flash: { tps: [21216, 21216], kind: "measured", at: 181 }
      }
    },
    {
      key: "gb300", label: "GB300 NVL72", unit: "rack", gpus: 72, year: 2025,
      powerText: "132 to 142 kW", powerKw: 137, costM: [4, 6.5],
      tput: {
        kimi: { tps: [180, 180], kind: "measured", at: 100 },
        muse: { tps: [567, 567], kind: "measured", at: 100 },
        flash: { tps: [9023, 9023], kind: "measured", at: 122 }
      }
    },
    {
      key: "b300", label: "B300 8-GPU", unit: "node", gpus: 8, year: 2025,
      powerText: "14 to 15 kW", powerKw: 14.5, costM: [0.40, 0.65],
      tput: {
        kimi: { tps: [98, 98], kind: "measured", at: 100 },
        muse: { tps: [338, 338], kind: "measured", at: 100 },
        flash: { tps: [6562, 6562], kind: "measured", at: 100 }
      }
    },
    {
      // AMD. Power: 8 x 1.4 kW accelerators plus host; price: reseller range
      // for an 8-GPU system (SOURCES.md section 23).
      key: "mi355x", label: "MI355X 8-GPU", unit: "node", gpus: 8, year: 2025,
      powerText: "13 to 17 kW", powerKw: 15, costM: [0.30, 0.39],
      tput: {
        kimi: { tps: [84, 84], kind: "measured", at: 100 },
        muse: { tps: [314, 314], kind: "measured", at: 100 },
        flash: { tps: [2628, 2628], kind: "measured", at: 100 }
      }
    },
    {
      key: "gb200", label: "GB200 NVL72", unit: "rack", gpus: 72, year: 2024,
      powerText: "about 120 kW", powerKw: 120, costM: [2, 3.9],
      tput: {
        kimi: { tps: [73, 73], kind: "measured", at: 100 },
        muse: { tps: [304, 304], kind: "measured", at: 112 },
        flash: { tps: [5935, 5935], kind: "measured", at: 126 }
      }
    },
    {
      key: "b200", label: "B200 8-GPU", unit: "node", gpus: 8, year: 2024,
      powerText: "about 14.3 kW", powerKw: 14.3, costM: [0.36, 0.56],
      tput: {
        kimi: { tps: [23, 23], kind: "measured", at: 100 },
        muse: { tps: [301, 301], kind: "measured", at: 100 },
        flash: { tps: [2800, 2800], kind: "measured", at: 107 }
      }
    },
    {
      key: "h200", label: "H200 8-GPU", unit: "node", gpus: 8, year: 2024,
      powerText: "about 10.2 kW", powerKw: 10.2, costM: [0.30, 0.35],
      tput: {
        kimi: { tps: null, kind: "not-run", at: null },
        muse: { tps: [43, 43], kind: "measured", at: 100 },
        flash: { tps: [212, 212], kind: "measured", at: 100 }
      }
    },
    {
      key: "h100", label: "H100 8-GPU", unit: "node", gpus: 8, year: 2022,
      powerText: "about 10.2 kW", powerKw: 10.2, costM: [0.19, 0.44],
      tput: {
        kimi: { tps: null, kind: "not-run", at: null },
        muse: { tps: null, kind: "not-run", at: null },
        flash: { tps: [123, 123], kind: "measured", at: 100 }
      }
    }
  ];

  /*
   * Measured points from InferenceX (../raw/inferencex/, 2026-12-06 snapshot,
   * AgentX workload, best series per system): [tok/s per user (P90), output tok/s per chip].
   * Used for speeds other than 100; at 100 the table above is used, which
   * holds the same data interpolated to 100.
   */
  var CURVES = {
    vr_kimi: [[69.3, 625], [98.2, 541], [114.5, 452], [156.3, 307], [183.8, 244], [283.3, 155], [340.1, 106], [409.8, 47.1], [502.5, 29.3], [578, 19.6], [757.6, 11.8]],
    vr_muse: [[120.3, 1174.3], [277.8, 650.9], [400, 521.7], [568.2, 330.9], [1136.4, 60.1]],
    vr_flash: [[180.8, 21216], [259.7, 18485], [411.5, 11776], [561.8, 7502], [840.3, 1141], [1030.9, 750], [1724.1, 29.6]],
    gb300_kimi: [[48.6, 288], [61.2, 264], [113.3, 151], [143.7, 80.4], [182.1, 37.3], [222.2, 17.1], [320.5, 14.3], [420.2, 11.5]],
    gb300_muse: [[78.4, 613.1], [125.9, 511.5], [178.9, 438.1], [246.9, 350.8], [347.2, 248.9], [465.1, 155], [561.8, 103.2], [729.9, 61.5], [735.3, 24.2]],
    gb300_flash: [[121.5, 9023], [145.3, 8827], [208.3, 7857], [323.6, 4314], [431, 374], [769.2, 122], [806.5, 71.8], [961.5, 52.1]],
    gb200_kimi: [[60, 180], [61.3, 141], [84.1, 114], [101, 70.5], [131.8, 26.5], [189.4, 12.7], [227.8, 8.3]],
    gb200_muse: [[112.4, 304], [158.2, 245.9], [191.9, 165.4], [234.7, 153.2], [263.9, 124.8], [321.5, 82.7], [359.7, 55.4], [389.1, 38.9]],
    gb200_flash: [[125.6, 5935], [191.9, 5424], [229.9, 4692], [327.9, 3119], [450.5, 190], [543.5, 140], [636.9, 68.5]],
    b300_kimi: [[37.5, 184], [44.1, 162], [56.6, 152], [63, 124], [78.4, 103], [101.4, 97.5], [142.7, 41.8], [190.5, 25.2], [242.1, 17]],
    b300_muse: [[69.5, 385.6], [108.1, 324.9], [120.9, 265.7], [137.6, 260], [199.2, 164.6], [255.1, 132.7], [265.3, 116], [375.9, 87.3], [440.5, 45.7], [523.6, 30]],
    b300_flash: [[94.8, 6756], [131.4, 5389], [197.2, 4130], [249.4, 3025], [330, 1045], [418.4, 195], [704.2, 48.4]],
    b200_kimi: [[37.9, 51.9], [40.9, 48.1], [53.2, 43.3], [54.8, 35], [86.4, 27.4], [133.3, 10.9], [138.5, 8.4], [155.3, 7.1]],
    b200_muse: [[82.9, 304.1], [113.6, 298.1], [133.9, 219.7], [172.1, 162.7], [301.2, 84.8], [358.4, 65.5], [429.2, 30.8], [478.5, 20.7]],
    b200_flash: [[106.7, 2800], [112.4, 2717], [125.5, 2590], [173.9, 2052], [201.2, 1426], [211.4, 1258], [245.1, 855], [381.7, 275], [416.7, 189], [531.9, 139], [613.5, 67.8]],
    mi355x_kimi: [[45.2, 156], [74.6, 115], [85.4, 101], [108.5, 74.8], [144.9, 45.6], [218.8, 26], [295, 18]],
    mi355x_muse: [[78.5, 341.1], [101.4, 311.9], [125.8, 264.6], [225.2, 139.5], [440.5, 81.9], [485.4, 66.7], [645.2, 43.3]],
    mi355x_flash: [[32.7, 3829], [101.7, 2598], [200, 1423], [310.6, 372], [458.7, 229], [588.2, 134], [591.7, 108], [735.3, 57.8], [746.3, 48.6], [787.4, 24.9]],
    h200_muse: [[43.6, 81.5], [52.1, 65.5], [101.4, 42.1], [144.9, 23.3], [159.2, 18.1], [188.7, 14.7]],
    h200_flash: [[38.9, 503], [69.9, 302], [114.3, 169], [182.1, 105], [243.9, 57], [268.1, 47.3], [312.5, 38.5], [342.5, 19.7]],
    h100_flash: [[67.9, 130], [100.9, 123], [118.2, 110], [134.8, 85.7], [188, 52.9], [255.8, 28.4], [281.7, 23], [323.6, 19.4]]
  };
  var SPEEDS = [30, 50, 100, 150, 200];
  var DEFAULT_SPEED = 100;

  function roundTps(v) { return v >= 10 ? Math.round(v) : Math.round(v * 1000) / 1000; }

  /*
   * Throughput entry of one system and model at a speed per user.
   *   below the slowest measured point: that point is used (it is faster
   *     than asked for), "at" gives its speed
   *   above the fastest measured point: the system does not reach the speed;
   *     the fastest point is used and the row is marked "below-target"
   */
  function tputAt(sys, modelKey, speed) {
    var base = sys.tput[modelKey];
    if (speed === DEFAULT_SPEED) return base;
    // Our estimate from the vLLM measurement at 387 tok/s per user and at
    // peak; every offered speed is slower, so the same range is used.
    if (base.kind === "estimate") return base;
    var c = CURVES[sys.key + "_" + modelKey];
    if (!c) return base;                       // not run, or never near any offered speed
    var first = c[0], last = c[c.length - 1], i;
    if (speed <= first[0]) return { tps: [roundTps(first[1]), roundTps(first[1])], kind: "measured", at: Math.round(first[0]) };
    if (speed > last[0]) return { tps: [roundTps(last[1]), roundTps(last[1])], kind: "below-target", at: Math.round(last[0]) };
    for (i = 1; i < c.length; i++) {
      if (speed <= c[i][0]) {
        var v = c[i - 1][1] + (speed - c[i - 1][0]) / (c[i][0] - c[i - 1][0]) * (c[i][1] - c[i - 1][1]);
        return { tps: [roundTps(v), roundTps(v)], kind: "measured", at: speed };
      }
    }
    return base;
  }

  // ---- Scenario defaults -------------------------------------------------

  /*
   * Default scenario ("Today"). Chat tier is 20 minutes of interaction a day
   * at 10,000 output tokens per hour (about 3,333 output tokens a day).
   */
  function baseScenario() {
    return {
      shareChat: 44.3,        // % of employed
      shareAgent: 2.5,
      sharePower: 0.2,
      chatMinutes: 20,        // minutes of chat interaction per day
      chatTokHour: 10000,     // output tokens the model produces per hour of chat interaction
      agentHours: 1,          // hours a day the agents run, agent tier (today)
      agentParallel: 1,       // agents running in parallel, agent tier
      powerHours: 8,          // hours a day the agents run, power tier (today)
      powerParallel: 4,       // agents running at once, power tier (today)
      agentTokHour: 50000,    // output tokens one agent produces per hour of work, waiting included
      agentsPer100: 0.6,      // always-on agents per 100 employed people (today)
      alwaysOnHours: 4,       // hours a day an always-on agent actually works (today)
      windowHours: 8,         // length of the working day over which people's use is spread
      overhead: 20,           // % on top of the power of the systems, for cooling and the building
      price: 0.19             // CHF per kWh
    };
  }

  function defaultsToday() {
    return baseScenario();
  }

  // README "Near-future scenario".
  function defaults2030() {
    var s = baseScenario();
    s.shareChat = 43.7;
    s.shareAgent = 23.3;
    s.sharePower = 3;
    s.agentHours = 4;        // by 2030 agents work for longer and more independently
    s.powerHours = 12;
    s.agentParallel = 3;
    s.powerParallel = 8;
    s.agentsPer100 = 3.6;
    s.alwaysOnHours = 8;
    s.price = 0.24;         // 2025 price plus one centime a year, the pace of 2015 to 2025
    return s;
  }

  // ---- Computation -------------------------------------------------------

  function num(x, fallback) {
    var v = typeof x === "number" ? x : parseFloat(x);
    return isFinite(v) ? v : fallback;
  }

  function clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v));
  }

  /*
   * Return a cleaned copy of a scenario: numbers only, nothing negative,
   * tier shares summing to at most 100 (the remainder is "no significant
   * use"). Shares are reduced in the order power, agent, chat if they
   * exceed 100 together.
   */
  function sanitise(s) {
    var d = baseScenario();
    var o = {};
    o.shareChat = clamp(num(s.shareChat, d.shareChat), 0, 100);
    o.shareAgent = clamp(num(s.shareAgent, d.shareAgent), 0, 100 - o.shareChat);
    o.sharePower = clamp(num(s.sharePower, d.sharePower), 0, 100 - o.shareChat - o.shareAgent);
    o.chatMinutes = clamp(num(s.chatMinutes, d.chatMinutes), 0, 1440);
    o.chatTokHour = Math.max(0, num(s.chatTokHour, d.chatTokHour));
    o.agentHours = clamp(num(s.agentHours, d.agentHours), 0, 24);
    o.powerHours = clamp(num(s.powerHours, d.powerHours), 0, 24);
    o.agentParallel = Math.max(0, num(s.agentParallel, d.agentParallel));
    o.powerParallel = Math.max(0, num(s.powerParallel, d.powerParallel));
    o.agentTokHour = Math.max(0, num(s.agentTokHour, d.agentTokHour));
    o.agentsPer100 = Math.max(0, num(s.agentsPer100, d.agentsPer100));
    o.alwaysOnHours = clamp(num(s.alwaysOnHours, d.alwaysOnHours), 0, 24);
    o.tokensPerAgent = o.alwaysOnHours * o.agentTokHour;
    o.windowHours = clamp(num(s.windowHours, d.windowHours), 0.1, 24);
    o.overhead = clamp(num(s.overhead, d.overhead), 0, 200);
    o.price = Math.max(0, num(s.price, d.price));
    return o;
  }

  function systemRow(sys, modelKey, rate, price, speed, overhead) {
    var t = tputAt(sys, modelKey, speed);
    if (!t.tps) {
      return {
        model: modelKey, kind: t.kind, at: t.at, tps: null,
        systems: null, powerMW: null, totalMW: null, energyMWh: null,
        elecDay: null, elecYear: null, hardware: null
      };
    }
    // Low system count comes from the high throughput and the reverse.
    var counts = [t.tps[1], t.tps[0]].map(function (tps) {
      return Math.ceil(rate / (tps * sys.gpus) - 1e-9);
    });
    function both(f) { return [f(counts[0]), f(counts[1])]; }
    var powerMW = both(function (n) { return n * sys.powerKw / 1000; });
    var totalMW = powerMW.map(function (p) { return p * (1 + overhead / 100); });
    var energyMWh = totalMW.map(function (p) { return p * 24; });
    var elecYear = energyMWh.map(function (e) { return e * 1000 * 365 * price; });
    return {
      model: modelKey,
      kind: t.kind,
      at: t.at,
      tps: t.tps,
      systems: counts,                          // [low, high]
      powerMW: powerMW,                         // [low, high], systems only
      totalMW: totalMW,                         // with the overhead for cooling and the building
      energyMWh: energyMWh,                     // per day
      elecDay: energyMWh.map(function (e) { return e * 1000 * price; }),
      elecYear: elecYear,                       // CHF
      hardware: [counts[0] * sys.costM[0] * 1e6, counts[1] * sys.costM[1] * 1e6] // USD
    };
  }

  function compute(input, speedIn) {
    var speed = SPEEDS.indexOf(Number(speedIn)) >= 0 ? Number(speedIn) : DEFAULT_SPEED;
    var s = sanitise(input);
    var agentHourTokens = s.agentTokHour;
    var shareNone = Math.max(0, 100 - s.shareChat - s.shareAgent - s.sharePower);

    var tierDefs = [
      { key: "none", label: "No significant use", share: shareNone, perPerson: 0 },
      { key: "chat", label: "Chat users", share: s.shareChat, perPerson: s.chatMinutes / 60 * s.chatTokHour },
      { key: "agent", label: "Agent users", share: s.shareAgent, perPerson: s.agentHours * s.agentParallel * agentHourTokens },
      { key: "power", label: "Power agent users", share: s.sharePower, perPerson: s.powerHours * s.powerParallel * agentHourTokens }
    ];
    var human = 0;
    var tiers = tierDefs.map(function (t) {
      var people = EMPLOYED * t.share / 100;
      var tokens = people * t.perPerson;
      human += tokens;
      return { key: t.key, label: t.label, share: t.share, people: people, perPerson: t.perPerson, tokens: tokens };
    });

    var agents = EMPLOYED * s.agentsPer100 / 100;
    var alwaysOn = agents * s.tokensPerAgent;

    // Busy hours. People's use is spread evenly over the working day, so the
    // share of a tier's chats or agents running at any moment of it is its
    // daily hours over the length of the working day, at most all of them.
    // Always-on agents run evenly over 24 hours.
    function busyShare(hoursPerDay) {
      return Math.min(1, hoursPerDay / s.windowHours);
    }
    var perSec = agentHourTokens / 3600;
    var chatRunning = tiers[1].people * busyShare(s.chatMinutes / 60);
    var agentRunning = tiers[2].people * s.agentParallel * busyShare(s.agentHours);
    var powerRunning = tiers[3].people * s.powerParallel * busyShare(s.powerHours);
    var alwaysOnRunning = agents * s.alwaysOnHours / 24;
    var humanRate = chatRunning * s.chatTokHour / 3600 + (agentRunning + powerRunning) * perSec;
    var alwaysOnRate = alwaysOn / (24 * 3600);
    var rate = humanRate + alwaysOnRate;
    var running = chatRunning + agentRunning + powerRunning + alwaysOnRunning;
    var utilisation = rate > 0 ? (human + alwaysOn) / (rate * 86400) : 0;

    var systems = SYSTEMS.map(function (sys) {
      return {
        key: sys.key, label: sys.label, unit: sys.unit,
        rows: MODELS.map(function (m) { return systemRow(sys, m.key, rate, s.price, speed, s.overhead); })
      };
    });

    var monthDemand = human * (260 / 12) + alwaysOn * 30;
    var monthCapacity = rate * 86400 * 30;

    return {
      input: s,
      agentHourTokens: agentHourTokens,
      agentEquivHours: agentHourTokens > 0 ? s.tokensPerAgent / agentHourTokens : 0,
      tiers: tiers,
      human: human,
      agents: agents,
      alwaysOn: alwaysOn,
      total: human + alwaysOn,
      monthDemand: monthDemand,
      monthCapacity: monthCapacity,
      perEmployed: (human + alwaysOn) / EMPLOYED,
      humanRate: humanRate,
      alwaysOnRate: alwaysOnRate,
      rate: rate,
      sessions: running,                        // chats and agents running at once in the busy hour
      running: { chat: chatRunning, agent: agentRunning, power: powerRunning, alwaysOn: alwaysOnRunning },
      utilisation: utilisation,
      speed: speed,
      systems: systems
    };
  }

  // ---- Swiss context (fixed comparators) ----------------------------------

  /*
   * Only figures marked "checked" in ../energy-ch.md and ../datacentres-ch.md.
   * Energy in TWh a year, capacity in MW.
   */
  var SWISS = {
    finalConsumptionTWh: 58.0,   // final electricity consumption, 2025
    dataCentresTWh: 2.1,         // all Swiss data centres, 2024
    zurichTWh: 2.7,              // city of Zurich, total, 2024 (about)
    railwaysTWh: 3.11,           // all railways, 2025
    rentalCapacityMW: 340,       // rental data centre capacity, mid 2026 (CBRE)
    rentalCapacity2030MW: 626,   // same, forecast for 2030 (CBRE)
    beznauUnitMW: 365,           // net capacity of one Beznau nuclear unit
    leibstadtMW: 1233,           // net capacity of Leibstadt, the newest and largest plant (1984)
    beznauUnitTWh: 2.91,         // output of Beznau unit 1, 2025
    leibstadtTWh: 9.56,          // output of Leibstadt, 2025
    gotthardUSD: 14.3e9,         // Gotthard Base Tunnel effective total cost: CHF 12.2B (~$14.3B at 0.85 CHF/USD)
    swissSpeechMonthTokens: 5.8e12, // 9.13M people x 16,000 words/day x 30 days x 1.33 tok/word
    allBooksTokens: 13e12           // ~130M unique books ever published x 100,000 tokens/book
  };

  /*
   * Put a facility power load in MW (including cooling overhead when passed
   * row.totalMW) into Swiss terms. Energy assumes full power for 8,760 hours
   * a year (the same basis as electricity per year above). Ratios are plain
   * fractions (0.24 = 24%).
   */
  function context(powerMW) {
    var twh = powerMW * 8760 / 1e6;
    return {
      powerMW: powerMW,
      twhYear: twh,
      ofFinalConsumption: twh / SWISS.finalConsumptionTWh,
      ofDataCentres: twh / SWISS.dataCentresTWh,
      ofZurich: twh / SWISS.zurichTWh,
      ofRailways: twh / SWISS.railwaysTWh,
      ofRentalCapacity: powerMW / SWISS.rentalCapacityMW,
      ofRentalCapacity2030: powerMW / SWISS.rentalCapacity2030MW,
      ofBeznauUnit: powerMW / SWISS.beznauUnitMW,
      ofLeibstadt: powerMW / SWISS.leibstadtMW,
      ofBeznauUnitOutput: twh / SWISS.beznauUnitTWh,
      ofLeibstadtOutput: twh / SWISS.leibstadtTWh
    };
  }

  return {
    EMPLOYED: EMPLOYED,
    SIZE_CLASSES: SIZE_CLASSES,
    MODELS: MODELS,
    SYSTEMS: SYSTEMS,
    SPEEDS: SPEEDS,
    DEFAULT_SPEED: DEFAULT_SPEED,
    tputAt: tputAt,
    defaultsToday: defaultsToday,
    defaults2030: defaults2030,
    SWISS: SWISS,
    context: context,
    sanitise: sanitise,
    compute: compute
  };
});
