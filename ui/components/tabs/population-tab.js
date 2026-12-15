/**
 * Population Tab — Full demographics, citizens, vital stats, employment/education, migration
 * Sovereignty Epochs
 */

(function () {
    'use strict';

    // ── Filter state (module-level, persists across renders) ──────────────────
    var _citizenFilters = {
        ageGroup:   'all',
        employment: 'all',
        education:  'all',
        military:   'all',
        sort:       'age',
        page:       0
    };

    // ── Helpers ───────────────────────────────────────────────────────────────

    function fmt(n) {
        if (typeof number === 'function') return number(n);
        return (n || 0).toLocaleString();
    }

    function pct(val, total) {
        if (!total) return '0%';
        return Math.round((val / total) * 100) + '%';
    }

    function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v || 0)); }

    function barFill(value, max, cls) {
        var w = max > 0 ? Math.round(clamp(value, 0, max) / max * 100) : 0;
        return '<div class="pop-age-bar"><div class="pop-age-bar-fill ' + (cls || '') + '" style="width:' + w + '%"></div></div>';
    }

    function statBar(value, cls) {
        var v = clamp(value, 0, 100);
        return '<div class="citizen-stat-bar"><div class="citizen-stat-bar-fill ' + cls + '" style="width:' + v + '%"></div></div>';
    }

    function statClass(v) {
        return v >= 70 ? 'good' : v >= 40 ? 'warn' : 'bad';
    }

    function uBadge(rate) {
        var r = parseFloat(rate) || 0;
        var cls = r < 5 ? 'green' : r < 15 ? 'yellow' : 'red';
        return '<span class="pop-unemployment-badge ' + cls + '">' + r.toFixed(1) + '% unemployed</span>';
    }

    // ── Section 1: Hero snapshot ──────────────────────────────────────────────

    function renderHeroSection(overview, nation) {
        var total      = nation.population || 0;
        var growthRate = overview.vitalStatistics?.dailyGrowthRate || '0';
        var dailyGain  = Math.round(total * (parseFloat(growthRate) / 100));
        var direction  = dailyGain >= 0 ? '+' : '';

        var summaryLine = total === 0
            ? 'Your nation has no population yet. Build land and infrastructure to attract settlers.'
            : 'Your nation has ' + fmt(total) + ' people. At the current growth rate (' + direction + growthRate + '%/day) you gain roughly ' + fmt(Math.abs(dailyGain)) + ' people per day.';

        var taxable    = overview.taxablePopulation     || 0;
        var milElig    = overview.militaryEligiblePopulation || Math.floor(total * 0.4);
        var drafted    = overview.draftedMilitaryPopulation  || 0;
        var workforce  = overview.employment?.workforce  || Math.floor(total * 0.6);
        var dependents = total - workforce;
        var birthRate  = overview.vitalStatistics?.birthRate  || '0';
        var deathRate  = overview.vitalStatistics?.deathRate  || '0';
        var netMig     = overview.netMigration || 0;

        var metrics = [
            { label: 'Total Population',    value: fmt(total),                 sub: '' },
            { label: 'Daily Growth Rate',   value: direction + growthRate + '%', sub: direction + fmt(Math.abs(dailyGain)) + ' people/day' },
            { label: 'Birth Rate',          value: birthRate + '%',            sub: 'annual' },
            { label: 'Death Rate',          value: deathRate + '%',            sub: 'annual' },
            { label: 'Net Migration',       value: (netMig >= 0 ? '+' : '') + fmt(netMig), sub: 'per day' },
            { label: 'Taxable Citizens',    value: fmt(taxable),               sub: pct(taxable, total) },
            { label: 'Military Eligible',   value: fmt(milElig),               sub: pct(milElig, total) },
            { label: 'Currently Drafted',   value: fmt(drafted),               sub: pct(drafted, milElig) },
            { label: 'Workforce',           value: fmt(workforce),             sub: pct(workforce, total) },
            { label: 'Dependents',          value: fmt(dependents),            sub: pct(dependents, total) }
        ];

        var cards = metrics.map(function (m) {
            return '<div class="pop-metric-card card">'
                + '<span class="metric-label">' + m.label + '</span>'
                + '<span class="metric-value">' + m.value + '</span>'
                + (m.sub ? '<span class="pop-metric-sub">' + m.sub + '</span>' : '')
                + '</div>';
        }).join('');

        return '<div class="eyebrow">People &amp; Demographics</div>'
            + '<h1 style="margin:0.25rem 0 0.5rem;">Population</h1>'
            + '<p class="pop-summary-line muted">' + summaryLine + '</p>'
            + '<div class="pop-snapshot-grid">' + cards + '</div>';
    }

    // ── Section 2: Age distribution ───────────────────────────────────────────

    function renderAgeDistribution(overview) {
        var dist = (overview.ageDistribution || []);
        if (!dist.length) {
            return '<section class="card section"><h2>Age Distribution</h2><p class="muted">No demographic data yet.</p></section>';
        }

        var dominant = dist.reduce(function (best, d) { return d.count > best.count ? d : best; }, dist[0]);

        var rows = dist.map(function (d) {
            var w = parseFloat(d.percentage) || 0;
            return '<tr class="pop-age-row">'
                + '<td><strong>' + human(d.ageGroup) + '</strong></td>'
                + '<td class="muted" style="font-size:0.8em;">' + (d.ageRange || '') + '</td>'
                + '<td>' + fmt(d.count) + '</td>'
                + '<td>' + d.percentage + '%</td>'
                + '<td>' + (d.taxable ? '<span class="pop-age-badge taxable">Taxable</span>' : '—') + '</td>'
                + '<td>' + (d.militaryEligible ? '<span class="pop-age-badge military">Military</span>' : '—') + '</td>'
                + '<td class="pop-age-bar-wrap">' + barFill(w, 100) + '</td>'
                + '</tr>';
        }).join('');

        var notes = {
            elderly:    'Your population skews elderly — your tax base is thin. Improving healthcare and happiness helps younger groups survive longer.',
            senior:     'Many seniors in your population. Consider healthcare investments to manage costs.',
            middleAged: 'A mature workforce is your backbone. Good for taxes and production.',
            adult:      'A healthy adult workforce dominates — strong tax revenue and military pool.',
            youngAdult: 'Your nation is young and energetic. High growth potential ahead.',
            teen:       'A youthful nation — invest in education now to unlock future productivity.',
            child:      'Many children — high future potential, but heavy dependency burden today.',
        };
        var note = notes[dominant.ageGroup] || 'Your population is growing.';

        return '<section class="card section">'
            + '<h2>Age Distribution</h2>'
            + '<div class="table-wrap"><table class="pop-age-table">'
            + '<thead><tr><th>Age Group</th><th>Age Range</th><th>Count</th><th>%</th><th>Taxable</th><th>Military</th><th style="min-width:100px">Share</th></tr></thead>'
            + '<tbody>' + rows + '</tbody>'
            + '</table></div>'
            + '<p class="pop-section-note muted" style="margin-top:0.75rem;">' + note + '</p>'
            + '</section>';
    }

    // ── Section 3: Vital statistics ───────────────────────────────────────────

    function renderVitalStats(overview, nation) {
        var ns      = nation.nationStats || {};
        var vital   = overview.vitalStatistics || {};
        var hap     = nation.happiness || 50;
        var disease = ns.disease || 0;
        var env     = ns.environment || 50;
        var poll    = ns.pollution || 0;
        var crime   = ns.crime || 0;
        var tech    = nation.tech || 0;
        var edictMod = (nation.edictEffects?.birthRateModifier || 0) * 100;

        function factorRow(label, value, positive) {
            var cls = positive ? 'positive' : 'negative';
            return '<div class="pop-factor-row">'
                + '<span class="pop-factor-label">' + label + '</span>'
                + '<span class="pop-factor-value ' + cls + '">' + value + '</span>'
                + '</div>';
        }

        var birthRate   = parseFloat(vital.birthRate  || 0);
        var deathRate   = parseFloat(vital.deathRate  || 0);
        var dailyGrowth = parseFloat(vital.dailyGrowthRate || 0);
        var total       = nation.population || 0;
        var dailyBirths = Math.round(total * birthRate  / 100 / 365);
        var dailyDeaths = Math.round(total * deathRate  / 100 / 365);
        var net         = dailyBirths - dailyDeaths;

        var leftCol = '<div class="pop-vital-col">'
            + '<h3 style="margin:0 0 0.5rem;">Birth Rate Factors</h3>'
            + '<div class="pop-factor-row"><span class="pop-factor-label">Base birth rate</span><span>' + birthRate.toFixed(2) + '%/yr</span></div>'
            + factorRow('Happiness (' + Math.round(hap) + '/100)', (hap >= 50 ? '+' : '') + ((hap - 50) / 100 * 100).toFixed(1) + '%', hap >= 50)
            + factorRow('Disease (' + Math.round(disease) + ')', '-' + (disease / 100 * 25).toFixed(1) + '% max', false)
            + factorRow('Environment (' + Math.round(env) + '/100)', (env >= 50 ? '+' : '') + ((env - 50) / 100 * 50).toFixed(1) + '%', env >= 50)
            + factorRow('Tech level (' + tech + ')', '+' + Math.min(tech * 0.2, 50).toFixed(1) + '% birth boost', true)
            + (edictMod !== 0 ? factorRow('Edict modifier', (edictMod >= 0 ? '+' : '') + edictMod.toFixed(1) + '%', edictMod >= 0) : '')
            + '<div class="pop-net-gain" style="margin-top:0.75rem;padding-top:0.5rem;border-top:1px solid var(--border,#334155);">'
            + 'Net today: <strong>' + (net >= 0 ? '+' : '') + fmt(net) + '</strong> people'
            + ' (' + fmt(dailyBirths) + ' births − ' + fmt(dailyDeaths) + ' deaths)'
            + '</div>'
            + '</div>';

        var rightCol = '<div class="pop-vital-col">'
            + '<h3 style="margin:0 0 0.5rem;">Death Rate Factors</h3>'
            + '<div class="pop-factor-row"><span class="pop-factor-label">Base death rate</span><span>' + deathRate.toFixed(2) + '%/yr</span></div>'
            + factorRow('Disease (' + Math.round(disease) + ')', '+' + (disease / 100 * 25).toFixed(1) + '% max increase', disease > 0)
            + factorRow('Pollution (' + Math.round(poll) + ')', '+' + (Math.min(poll, 100) / 100 * 25).toFixed(1) + '% max increase', false)
            + factorRow('Crime (' + Math.round(crime) + ')', '+' + (Math.min(crime, 100) / 100 * 25).toFixed(1) + '% max increase', false)
            + factorRow('Happiness (' + Math.round(hap) + ')', hap < 50 ? '+' + ((50 - hap) / 50 * 25).toFixed(1) + '% increase' : 'No penalty', hap >= 50)
            + '</div>';

        return '<section class="card section">'
            + '<h2>Vital Statistics</h2>'
            + '<div class="pop-vital-layout">' + leftCol + rightCol + '</div>'
            + '</section>';
    }

    // ── Section 4: Employment & Education ────────────────────────────────────

    function renderEmploymentEducation(overview) {
        var emp = overview.employment || {};
        var edu = overview.education  || {};

        var workforce  = emp.workforce  || 0;
        var employed   = emp.employed   || 0;
        var unemployed = emp.unemployed || 0;
        var students   = emp.students   || 0;
        var retired    = emp.retired    || 0;
        var dependents = emp.dependents || 0;
        var uRate      = parseFloat(emp.unemploymentRate) || 0;
        var labPct     = parseFloat(emp.laborParticipation) || 0;

        var empRows = [
            ['Workforce',  workforce],
            ['Employed',   employed],
            ['Unemployed', unemployed],
            ['Students',   students],
            ['Retired',    retired],
            ['Dependents', dependents]
        ].map(function (r) {
            return '<div class="pop-emp-row"><span class="pop-emp-label">' + r[0] + '</span><span class="pop-emp-count">' + fmt(r[1]) + '</span></div>';
        }).join('');

        var empCard = '<div class="card section">'
            + '<h3>Employment</h3>'
            + empRows
            + '<div style="margin-top:0.75rem;">' + uBadge(uRate) + '</div>'
            + '<div class="pop-emp-row" style="margin-top:0.5rem;"><span class="pop-emp-label">Labour participation</span><span>' + labPct.toFixed(1) + '%</span></div>'
            + '<p class="muted" style="font-size:0.82em;margin-top:0.5rem;">High unemployment hurts happiness and tax revenue. Build more industries to create jobs.</p>'
            + '</div>';

        var eduLevels = [
            { key: 'noEducation',       label: 'No Education',  cls: 'none',      val: parseFloat(edu.noEducation  || 0) },
            { key: 'primaryEducation',  label: 'Primary',       cls: 'primary',   val: parseFloat(edu.primary      || 0) },
            { key: 'secondaryEducation',label: 'Secondary',     cls: 'secondary', val: parseFloat(edu.secondary    || 0) },
            { key: 'higherEducation',   label: 'Higher',        cls: 'higher',    val: parseFloat(edu.higher       || 0) }
        ];

        var eduRows = eduLevels.map(function (e) {
            return '<div class="pop-edu-row">'
                + '<span style="min-width:90px;font-size:0.88em;">' + e.label + '</span>'
                + '<div class="pop-edu-bar-wrap"><div class="pop-edu-bar"><div class="pop-edu-bar-fill ' + e.cls + '" style="width:' + e.val + '%"></div></div></div>'
                + '<span style="min-width:40px;text-align:right;font-size:0.88em;">' + e.val.toFixed(1) + '%</span>'
                + '</div>';
        }).join('');

        var progressing = edu.progressingCount || 0;
        var higherPct   = parseFloat(edu.higher || 0);

        var eduCard = '<div class="card section">'
            + '<h3>Education</h3>'
            + eduRows
            + (progressing > 0 ? '<p class="muted" style="font-size:0.82em;margin-top:0.5rem;">' + fmt(progressing) + ' citizens currently advancing their education.</p>' : '')
            + '<p class="muted" style="font-size:0.82em;margin-top:0.5rem;">'
            + (higherPct >= 20 ? 'Strong higher education — your tech research is productive.' : 'Build schools and universities to increase literacy and education levels.')
            + '</p>'
            + '</div>';

        return '<section class="section">'
            + '<h2>Employment &amp; Education</h2>'
            + '<div class="pop-cards-2col">' + empCard + eduCard + '</div>'
            + '</section>';
    }

    // ── Section 5: Citizens directory ────────────────────────────────────────

    function citizenCard(c, nation) {
        var job      = c.job ? (esc(c.job.title || c.occupation || 'Worker') + ' (L' + (c.job.level || 1) + ')') : (c.occupation ? esc(c.occupation) : 'Unemployed');
        var hVal     = clamp(c.health     || 100, 0, 100);
        var hapVal   = clamp(c.happiness  || 50,  0, 100);
        var loyVal   = clamp(c.loyalty    || 50,  0, 100);
        var litVal   = clamp(c.literacyScore || 0, 0, 200);
        var quote    = (typeof citizenSayText === 'function' && nation)
            ? esc(citizenSayText(c, nation))
            : (c.currentThought ? esc(c.currentThought) : '"Just living my life."');

        var tags = [];
        if (c.isMilitary)        tags.push('<span class="citizen-tag military">⚔ ' + esc(c.unitType || 'Military') + '</span>');
        else if (c.isVeteran)    tags.push('<span class="citizen-tag veteran">🎖 Veteran</span>');
        if (c.isEmployed)        tags.push('<span class="citizen-tag employed">✓ Employed</span>');
        else if (c.employmentStatus === 'unemployed') tags.push('<span class="citizen-tag unemployed">✗ Unemployed</span>');
        if (c.education && c.education !== 'none') tags.push('<span class="citizen-tag">' + esc(human(c.education)) + '</span>');

        return '<div class="citizen-card" data-citizen-id="' + c.id + '">'
            + '<div class="citizen-row-1">'
            + '<span class="citizen-name">' + esc(c.name || ('Citizen #' + c.id)) + '</span>'
            + '<span class="citizen-meta">' + esc(human(c.ageGroup || 'adult')) + ' · ' + Math.round(c.age || 0) + ' days old · ' + esc(c.gender || '?') + '</span>'
            + '</div>'
            + '<div class="citizen-row-2">'
            + '<span>' + job + '</span>'
            + '<span>' + (typeof money === 'function' ? money(c.income || 0) : '$' + (c.income || 0)) + '/day</span>'
            + '<span>Literacy ' + Math.round(litVal) + '</span>'
            + '</div>'
            + '<div class="citizen-row-2" style="margin-top:0.3rem;">'
            + '<span class="citizen-stat-bar-wrap">Health ' + statBar(hVal, statClass(hVal)) + ' ' + Math.round(hVal) + '</span>'
            + '<span class="citizen-stat-bar-wrap">Happiness ' + statBar(hapVal, statClass(hapVal)) + ' ' + Math.round(hapVal) + '</span>'
            + '<span class="citizen-stat-bar-wrap">Loyalty ' + statBar(loyVal, statClass(loyVal)) + ' ' + Math.round(loyVal) + '</span>'
            + '</div>'
            + (tags.length ? '<div class="citizen-tags">' + tags.join('') + '</div>' : '')
            + '<div class="citizen-quote">' + quote + '</div>'
            + '<div class="citizen-actions">'
            + '<button class="btn-sm" data-action="openCitizenDialog" data-citizen-id="' + c.id + '">Talk to citizen</button>'
            + '</div>'
            + '</div>';
    }

    function renderCitizensDirectory(overview, state) {
        var nation   = state.nation;
        var popSys   = window.PopulationSystem;
        var allCitizens = popSys && popSys.citizens
            ? Array.from(popSys.citizens.values())
            : (overview.citizens || []);

        // Apply filters
        var f = _citizenFilters;
        var filtered = allCitizens.filter(function (c) {
            if (f.ageGroup   !== 'all' && c.ageGroup        !== f.ageGroup)   return false;
            if (f.education  !== 'all' && (c.education || c.educationLevel) !== f.education) return false;
            if (f.military === 'military' && !c.isMilitary)                   return false;
            if (f.military === 'veteran'  && !c.isVeteran)                    return false;
            if (f.military === 'civilian' && (c.isMilitary || c.isVeteran))   return false;
            if (f.employment !== 'all') {
                var es = c.employmentStatus || (c.isEmployed ? 'employed' : 'unemployed');
                if (es !== f.employment) return false;
            }
            return true;
        });

        // Sort
        filtered.sort(function (a, b) {
            switch (f.sort) {
                case 'income':    return (b.income    || 0) - (a.income    || 0);
                case 'happiness': return (b.happiness || 0) - (a.happiness || 0);
                case 'literacy':  return (b.literacyScore || 0) - (a.literacyScore || 0);
                case 'age':
                default:          return (b.age || 0) - (a.age || 0);
            }
        });

        var PAGE_SIZE = 50;
        var totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
        f.page = clamp(f.page, 0, totalPages - 1);
        var page = f.page;
        var pageItems = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

        // Filter bar
        var ageGroupOpts = ['all','newborn','infant','toddler','child','teen','youngAdult','adult','middleAged','older','senior','elderly'];
        var empOpts      = ['all','employed','unemployed','student','retired','not_applicable'];
        var eduOpts      = ['all','none','primary','secondary','higher'];
        var milOpts      = ['all','military','veteran','civilian'];
        var sortOpts     = ['age','income','happiness','literacy'];

        function sel(opts, current, attr) {
            return '<select ' + attr + ' style="font-size:0.85em;">'
                + opts.map(function (o) {
                    return '<option value="' + o + '"' + (o === current ? ' selected' : '') + '>' + human(o) + '</option>';
                }).join('')
                + '</select>';
        }

        var filterBar = '<div class="pop-citizen-filter">'
            + '<label style="font-size:0.85em;">Age:</label>'      + sel(ageGroupOpts, f.ageGroup,   'data-pop-filter="ageGroup"')
            + '<label style="font-size:0.85em;">Employment:</label>' + sel(empOpts,    f.employment, 'data-pop-filter="employment"')
            + '<label style="font-size:0.85em;">Education:</label>'  + sel(eduOpts,    f.education,  'data-pop-filter="education"')
            + '<label style="font-size:0.85em;">Military:</label>'   + sel(milOpts,    f.military,   'data-pop-filter="military"')
            + '<label style="font-size:0.85em;">Sort by:</label>'    + sel(sortOpts,   f.sort,       'data-pop-sort')
            + '<span class="pop-citizen-count">' + fmt(filtered.length) + ' citizens' + (filtered.length !== allCitizens.length ? ' (filtered)' : '') + '</span>'
            + '</div>';

        var citizenList = pageItems.length === 0
            ? '<p class="empty">No citizens yet — your nation\'s people will appear here as the population grows.</p>'
            : pageItems.map(function (c) { return citizenCard(c, nation); }).join('');

        // Pagination
        var pageNav = '';
        if (totalPages > 1) {
            var btns = '';
            if (page > 0) btns += '<button class="pop-page-btn" data-pop-page="' + (page - 1) + '">‹ Prev</button>';
            btns += '<span class="pop-page-info">Page ' + (page + 1) + ' of ' + totalPages + '</span>';
            if (page < totalPages - 1) btns += '<button class="pop-page-btn" data-pop-page="' + (page + 1) + '">Next ›</button>';
            pageNav = '<div class="pop-pagination">' + btns + '</div>';
        }

        return '<section class="card section">'
            + '<h2>Citizens Directory</h2>'
            + filterBar
            + citizenList
            + pageNav
            + '</section>';
    }

    // ── Section 6: Migration & Territory ─────────────────────────────────────

    function renderMigrationTerritory(overview, nation) {
        var policy  = overview.migrationPolicy || (nation.edicts?.immigration ? human(nation.edicts.immigration) : 'Standard');
        var factors = overview.attractivenessFactors || overview.migrationFactors || {};
        var territories = overview.territories || overview.territorialBreakdown || [];

        var factorRows = [
            ['Happiness',   factors.happiness   || factors.happiness_factor],
            ['Literacy',    factors.literacy     || factors.literacy_factor],
            ['Technology',  factors.technology   || factors.technology_factor],
            ['Pollution',   factors.pollution    || factors.pollution_factor],
            ['Disease',     factors.disease      || factors.disease_factor],
            ['Crime',       factors.crime        || factors.crime_factor]
        ].filter(function (r) { return r[1] != null; }).map(function (r) {
            var v = parseFloat(r[1]) || 0;
            return '<div class="pop-attract-row"><span>' + r[0] + '</span><span>' + v.toFixed(2) + '</span></div>';
        }).join('');

        var terRows = '';
        if (Array.isArray(territories) && territories.length > 0) {
            terRows = '<table class="pop-territory-table"><thead><tr><th>Territory</th><th>Population</th><th>Density</th><th>Happiness</th></tr></thead><tbody>'
                + territories.map(function (t) {
                    var id  = t.id || t.territoryId || '?';
                    var pop = t.population || 0;
                    var den = t.density != null ? parseFloat(t.density).toFixed(2) : '—';
                    var hap = t.happiness != null ? Math.round(t.happiness) : '—';
                    return '<tr><td>' + esc(String(id)) + '</td><td>' + fmt(pop) + '</td><td>' + den + '</td><td>' + hap + '</td></tr>';
                }).join('')
                + '</tbody></table>';
        }

        return '<details class="card section pop-details" style="margin-top:1rem;">'
            + '<summary class="pop-collapsible-header" style="cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:center;">'
            + '<h2 style="margin:0;">Migration &amp; Territory</h2>'
            + '<span class="toggle-arrow">⌄</span>'
            + '</summary>'
            + '<div class="pop-collapsible-body" style="margin-top:0.75rem;">'
            + '<div class="pop-emp-row"><span class="pop-emp-label">Migration policy</span><span>' + esc(human(policy)) + '</span></div>'
            + (factorRows ? '<h3 style="margin:0.75rem 0 0.25rem;">Attractiveness Factors</h3>' + factorRows : '')
            + (terRows ? '<h3 style="margin:0.75rem 0 0.25rem;">Territory Breakdown</h3>' + terRows : '<p class="muted">No territories claimed yet.</p>')
            + '</div>'
            + '</details>';
    }

    // ── Main render function ──────────────────────────────────────────────────

    window.renderPopulationTab = function renderPopulationTab(state) {
        var nation  = state.nation;
        var popSys  = window.PopulationSystem;
        var overview = (popSys && typeof popSys.getPopulationOverview === 'function')
            ? popSys.getPopulationOverview()
            : {};

        // Wire filter/sort/page events using event delegation (called once per render)
        // We use a one-time flag to avoid stacking listeners
        if (!window._popTabEventsWired) {
            window._popTabEventsWired = true;
            document.addEventListener('change', function (e) {
                if (e.target.dataset.popFilter) {
                    _citizenFilters[e.target.dataset.popFilter] = e.target.value;
                    _citizenFilters.page = 0;
                    if (typeof render === 'function') render();
                }
                if (e.target.dataset.popSort !== undefined) {
                    _citizenFilters.sort = e.target.value;
                    _citizenFilters.page = 0;
                    if (typeof render === 'function') render();
                }
            });
            document.addEventListener('click', function (e) {
                var btn = e.target.closest('[data-pop-page]');
                if (btn) {
                    _citizenFilters.page = parseInt(btn.dataset.popPage, 10) || 0;
                    if (typeof render === 'function') render();
                }
            });
        }

        return '<div class="panel-content population-tab">'
            + renderHeroSection(overview, nation)
            + renderAgeDistribution(overview)
            + renderVitalStats(overview, nation)
            + renderEmploymentEducation(overview)
            + renderCitizensDirectory(overview, state)
            + renderMigrationTerritory(overview, nation)
            + '</div>';
    };

}());
