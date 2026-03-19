/**
 * ===============================================================================
 * PHARMACOKINETIC MODEL — Фармакокинетик модел
 * ===============================================================================
 * 
 * Бир камерали модел асосида:
 * C(t) = (F × D × ka) / (Vd × (ka - ke)) × (e^(-ke×t) - e^(-ka×t))
 * 
 * Ҳисобланади:
 * - Cmax (энг юқори концентрация)
 * - Tmax (Cmax га етиш вақти)
 * - AUC₀₋∞ (концентрация-вақт остидаги майдон)
 * - T½ (ярим чиқиш даври)
 * - Биофармацевтик баҳо
 * ===============================================================================
 */

/**
 * Тайёр дори турини баҳолаш
 * @param {Object} dosageForm — тайёр дори тури объекти
 * @returns {Object} баҳолаш натижалари
 */
function evaluateDosageForm(dosageForm) {
    const form = DOSAGE_FORMS[dosageForm.dosageFormId];
    const activeIng = ACTIVE_INGREDIENTS_DB[dosageForm.activeIngredientId];
    if (!form || !activeIng) return null;

    // Ёрдамчи моддалар маълумотлари
    const excipients = (dosageForm.excipients || []).map(e => ({
        ...e,
        data: EXCIPIENTS_DB[e.id]
    })).filter(e => e.data);

    const coatingMaterials = (dosageForm.coatingMaterials || []).map(e => ({
        ...e,
        data: EXCIPIENTS_DB[e.id]
    })).filter(e => e.data);

    // === БИОФАРМАЦЕВТИК БАҲО ===
    const biopharmScore = calcBiopharmScore(activeIng, form, excipients);

    // === ФАРМАКОКИНЕТИК ПРОГНОЗ ===
    const pkParams = calcPharmacokinetics(activeIng, form, dosageForm.dose || activeIng.doses?.[0] || 500);

    // === ЭРИШ ПРОГНОЗИ ===
    const dissolutionPrediction = calcDissolutionPrediction(activeIng, form, excipients);

    // === САМАРАДОРЛИК БАЛЛИ ===
    const efficacyScore = calcEfficacyScore(biopharmScore, pkParams, dissolutionPrediction, excipients, coatingMaterials);

    // === ОРГАНИЗМДАГИ БОСҚИЧЛАР ===
    const bodyStages = calcBodyStages(activeIng, form, pkParams);

    // === ТЕХНОЛОГИК ПРОГНОЗ (8 мезон) ===
    const techPrediction = calcTechPrediction(activeIng, form, excipients, coatingMaterials, dosageForm.dose || activeIng.doses?.[0] || 500);

    // === ТЕХНОЛОГИК ТАВСИЯЛАР ===
    const techRecommendations = generateTechRecommendations(techPrediction, form, excipients, coatingMaterials);

    return {
        biopharmScore,
        pkParams,
        dissolutionPrediction,
        efficacyScore,
        bodyStages,
        techPrediction,
        techRecommendations,
        concentrationCurve: generateConcentrationCurve(pkParams),
        activeIngredient: activeIng,
        dosageForm: form,
        excipients,
        coatingMaterials,
        summary: generateSummary(biopharmScore, pkParams, efficacyScore, activeIng, form)
    };
}

/**
 * Биофармацевтик баҳо
 */
function calcBiopharmScore(ai, form, excipients) {
    let score = 50; // базис

    // BCS класс бўйича
    const bcsScores = { 'I': 95, 'II': 70, 'III': 65, 'IV': 45 };
    score = bcsScores[ai.bcsClass] || 50;

    // Эришлик бўйича тузатиш
    if (ai.solubility) {
        const solVal = ai.solubility.value_pH7 || ai.solubility.value_pH4 || 1;
        if (solVal >= 10) score += 10;
        else if (solVal >= 1) score += 5;
        else score -= 5;
    }

    // Биомавжудлик бўйича тузатиш
    if (ai.bioavailability) {
        if (ai.bioavailability >= 70) score += 10;
        else if (ai.bioavailability >= 40) score += 5;
        else score -= 5;
    }

    // Дори шакли бўйича тузатиш
    if (form.properties?.absorptionRoute === 'sublingual') score += 8;
    if (form.properties?.absorptionRoute === 'parenteral') score += 15;
    if (form.properties?.releaseType === 'sustained') score -= 3;

    // Ёрдамчи моддалар таъсири
    excipients.forEach(exc => {
        if (exc.data.dissolutionEffect) score += (exc.data.dissolutionEffect - 0.5) * 10;
    });

    return Math.max(0, Math.min(100, Math.round(score)));
}

/**
 * Фармакокинетик параметрлар (бир камерали модел)
 */
function calcPharmacokinetics(ai, form, dose) {
    // Базис параметрлар
    const F = (ai.bioavailability || 50) / 100; // биомавжудлик фракцияси
    const D = dose; // мг

    // Сўрилиш константаси (ka) — дори шаклига боғлиқ
    let ka = 1.0; // соат⁻¹
    const disintTime = form.properties?.disintegrationTime;
    if (disintTime) {
        const avgDisint = (disintTime.min + disintTime.max) / 2;
        ka = 60 / (avgDisint + (form.properties?.absorptionDelay || 0) + 15);
    }
    if (form.properties?.absorptionRoute === 'sublingual') ka = 4.0;
    if (form.properties?.absorptionRoute === 'parenteral') ka = 10.0;
    if (form.properties?.releaseType === 'sustained') ka *= 0.3;

    // Чиқариш константаси (ke)
    let halfLife = 4; // соат (default)
    if (ai.halfLife) {
        const match = ai.halfLife.match(/(\d+\.?\d*)/);
        if (match) halfLife = parseFloat(match[1]);
    }
    const ke = 0.693 / halfLife;

    // Тарқалиш ҳажми (Vd) — тахминий
    const Vd = (D * F) / (10 * (ai.molecularWeight || 400) / 400); // L (тахминий)

    // Клиренс
    const CL = ke * Vd;

    // Tmax
    const Tmax = Math.log(ka / ke) / (ka - ke);

    // Cmax
    const Cmax = (F * D * ka) / (Vd * (ka - ke)) * (Math.exp(-ke * Tmax) - Math.exp(-ka * Tmax));

    // AUC
    const AUC = (F * D) / CL;

    // Терапевтик оралиқ (тахминий)
    const MEC = Cmax * 0.25; // Минимал самарали концентрация
    const MTC = Cmax * 2.0; // Максимал токсик концентрация

    return {
        F, D, ka, ke, Vd, CL, halfLife,
        Tmax: Math.max(0.1, Tmax),
        Cmax: Math.max(0, Cmax),
        AUC: Math.max(0, AUC),
        MEC, MTC,
        unit: 'мг/л'
    };
}

/**
 * Эриш прогнози (Noyes-Whitney ёндашуви)
 */
function calcDissolutionPrediction(ai, form, excipients) {
    let dissolutionRate = 50; // %/30 дақиқа

    // BCS класс
    if (ai.bcsClass === 'I' || ai.bcsClass === 'III') dissolutionRate = 85;
    else if (ai.bcsClass === 'II') dissolutionRate = 60;
    else dissolutionRate = 45;

    // Ёрдамчи моддалар таъсири
    excipients.forEach(exc => {
        if (exc.data.dissolutionEffect) {
            dissolutionRate += (exc.data.dissolutionEffect - 0.5) * 20;
        }
        if (exc.data.disintegrationEffect) {
            dissolutionRate += (exc.data.disintegrationEffect - 0.5) * 15;
        }
    });

    // Дори шакли таъсири
    if (form.properties?.releaseType === 'sustained') dissolutionRate *= 0.4;
    if (form.properties?.releaseType === 'delayed') dissolutionRate *= 0.6;

    dissolutionRate = Math.max(10, Math.min(100, dissolutionRate));

    return {
        rate30min: Math.round(dissolutionRate),
        rate60min: Math.round(Math.min(100, dissolutionRate * 1.3)),
        meetsUSP: dissolutionRate >= 80,
        description: dissolutionRate >= 80
            ? '✅ USP талабларига мос (≥80% / 30 дақиқа)'
            : dissolutionRate >= 60
                ? '⚠️ Ўрта эриш тезлиги — оптималлаш тавсия қилинади'
                : '❌ Паст эриш — таркиб қайта кўриб чиқилиши керак'
    };
}

/**
 * Самарадорлик умумий балли
 */
function calcEfficacyScore(biopharm, pk, dissolution, excipients, coating) {
    let score = 0;

    // Биофармацевтик баҳо (30%)
    score += biopharm * 0.30;

    // Эриш профили (25%)
    score += dissolution.rate30min * 0.25;

    // PK профили (25%)
    const pkScore = Math.min(100, (pk.Cmax > 0 ? 70 : 30) + (pk.AUC > 0 ? 30 : 0));
    score += pkScore * 0.25;

    // Ёрдамчи моддалар мослиги (10%)
    let compatScore = 80;
    excipients.forEach(exc => {
        if (exc.data.compatibilityWithCiprofloxacin) {
            compatScore = Math.min(compatScore, exc.data.compatibilityWithCiprofloxacin * 100);
        }
    });
    score += compatScore * 0.10;

    // Қобиқ сифати (10%)
    let coatScore = coating.length > 0 ? 75 : 100;
    coating.forEach(c => {
        if (c.data.stabilityContribution) coatScore += c.data.stabilityContribution * 10;
    });
    score += Math.min(100, coatScore) * 0.10;

    return {
        total: Math.round(Math.max(0, Math.min(100, score))),
        grade: getGrade(Math.round(score)),
        breakdown: {
            biopharm: Math.round(biopharm * 0.30),
            dissolution: Math.round(dissolution.rate30min * 0.25),
            pk: Math.round(pkScore * 0.25),
            compatibility: Math.round(compatScore * 0.10),
            coating: Math.round(Math.min(100, coatScore) * 0.10)
        }
    };
}

function getGrade(score) {
    if (score >= 85) return { letter: 'A', label: 'Аъло', color: '#10b981' };
    if (score >= 70) return { letter: 'B', label: 'Яхши', color: '#06b6d4' };
    if (score >= 55) return { letter: 'C', label: 'Ўрта', color: '#f59e0b' };
    if (score >= 40) return { letter: 'D', label: 'Паст', color: '#f97316' };
    return { letter: 'F', label: 'Ёмон', color: '#ef4444' };
}

/**
 * Организмдаги босқичлар
 */
function calcBodyStages(ai, form, pk) {
    const delay = form.properties?.absorptionDelay || 0;
    const disintAvg = form.properties?.disintegrationTime
        ? (form.properties.disintegrationTime.min + form.properties.disintegrationTime.max) / 2
        : 10;

    return [
        {
            name: 'Қабул',
            icon: '💊',
            time: '0 дақ',
            description: `${form.name} оғиз орқали қабул`,
            duration: 0
        },
        {
            name: 'Парчаланиш',
            icon: '💥',
            time: `${Math.round(delay + disintAvg / 2)} дақ`,
            description: `Ошқозон/ичакда парчаланиш (${disintAvg.toFixed(0)} дақ)`,
            duration: disintAvg
        },
        {
            name: 'Эриш',
            icon: '💧',
            time: `${Math.round(delay + disintAvg)} дақ`,
            description: 'Фаол модда эриш жараёни',
            duration: 15
        },
        {
            name: 'Сўрилиш',
            icon: '🔄',
            time: `${Math.round(pk.Tmax * 60 * 0.3)} дақ`,
            description: `${ai.absorptionSite || 'Ингичка ичак'} да сўрилиш`,
            duration: pk.Tmax * 60 * 0.5
        },
        {
            name: 'Қон системаси',
            icon: '🩸',
            time: `${(pk.Tmax * 60).toFixed(0)} дақ`,
            description: `Cmax = ${pk.Cmax.toFixed(2)} ${pk.unit} (Tmax = ${pk.Tmax.toFixed(1)} соат)`,
            duration: pk.halfLife * 60
        },
        {
            name: 'Тарқалиш',
            icon: '🎯',
            time: `${(pk.Tmax * 60 + 30).toFixed(0)} дақ`,
            description: `Тўқималарга тарқалиш (Vd = ${pk.Vd.toFixed(1)} Л)`,
            duration: 60
        },
        {
            name: 'Метаболизм',
            icon: '🔬',
            time: `${(pk.halfLife * 60).toFixed(0)} дақ`,
            description: `Жигарда метаболизм (T½ = ${pk.halfLife} соат)`,
            duration: pk.halfLife * 60
        },
        {
            name: 'Чиқариш',
            icon: '🚿',
            time: `${(pk.halfLife * 5 * 60).toFixed(0)} дақ`,
            description: `Буйракдан чиқариш (5×T½ = ${(pk.halfLife * 5).toFixed(0)} соат)`,
            duration: pk.halfLife * 4 * 60
        }
    ];
}

/**
 * Концентрация-вақт эгри чизиғи учун маълумотлар
 */
function generateConcentrationCurve(pk) {
    const points = [];
    const totalTime = pk.halfLife * 6; // 6 ярим давр
    const step = totalTime / 100;

    for (let t = 0; t <= totalTime; t += step) {
        const C = (pk.F * pk.D * pk.ka) / (pk.Vd * (pk.ka - pk.ke))
            * (Math.exp(-pk.ke * t) - Math.exp(-pk.ka * t));
        points.push({
            time: parseFloat(t.toFixed(2)),
            concentration: Math.max(0, parseFloat(C.toFixed(4)))
        });
    }

    return {
        labels: points.map(p => p.time.toFixed(1)),
        data: points.map(p => p.concentration),
        Tmax: pk.Tmax,
        Cmax: pk.Cmax,
        MEC: pk.MEC,
        MTC: pk.MTC
    };
}

/**
 * Хулоса ва тавсиялар
 */
function generateSummary(biopharm, pk, efficacy, ai, form) {
    const items = [];

    // BCS
    items.push(`📊 BCS ${ai.bcsClass || '?'} синфи — ${biopharm >= 70 ? 'яхши' : biopharm >= 50 ? 'ўрта' : 'паст'} биофармацевтик потенциал`);

    // PK
    items.push(`⏱️ Tmax = ${pk.Tmax.toFixed(1)} соат, Cmax = ${pk.Cmax.toFixed(2)} ${pk.unit}`);
    items.push(`📐 AUC = ${pk.AUC.toFixed(1)} ${pk.unit}·соат, T½ = ${pk.halfLife} соат`);

    // Самарадорлик
    items.push(`🎯 Умумий самарадорлик: ${efficacy.total}/100 (${efficacy.grade.letter} — ${efficacy.grade.label})`);

    // Тавсиялар
    if (biopharm < 60) {
        items.push('💡 Тавсия: Эришликни яхшиловчи ёрдамчи моддалар қўшинг (SLS, полисорбат)');
    }
    if (pk.Tmax > 3) {
        items.push('💡 Тавсия: Сўрилиш тезлигини оширувчи моддалар қўшинг');
    }
    if (form.requiresCoating) {
        items.push('💡 Қобиқ таркиби барқарорлик ва маскировка учун муҳим');
    }

    return items;
}

/**
 * Технологик прогноз — 8 мезон бўйича
 * (Барча таркиблар рейтингидаги SCORING_CRITERIA га мос)
 */
function calcTechPrediction(ai, form, excipients, coating, dose) {
    const criteria = {
        dissolution: { icon: '💧', name: 'Эриш профили', score: 0.5, details: [], weight: 0.15 },
        disintegration: { icon: '💥', name: 'Парчаланиш вақти', score: 0.5, details: [], weight: 0.12 },
        compressibility: { icon: '🔩', name: 'Прессланувчанлик', score: 0.5, details: [], weight: 0.12 },
        flowability: { icon: '🌊', name: 'Сочилувчанлик', score: 0.5, details: [], weight: 0.10 },
        coatingQuality: { icon: '🛡️', name: 'Қобиқ сифати', score: 0.5, details: [], weight: 0.12 },
        stability: { icon: '⏳', name: 'Барқарорлик', score: 0.5, details: [], weight: 0.13 },
        bioavailabilityPotential: { icon: '🎯', name: 'Биомавжудлик потенциали', score: 0.5, details: [], weight: 0.14 },
        safety: { icon: '🛟', name: 'Хавфсизлик', score: 0.5, details: [], weight: 0.12 }
    };

    // === DISSOLUTION ===
    let dissScore = 0.5;
    if (ai.bcsClass === 'I' || ai.bcsClass === 'III') { dissScore = 0.85; criteria.dissolution.details.push(`BCS ${ai.bcsClass} — юқори эришлик`); }
    else if (ai.bcsClass === 'II') { dissScore = 0.55; criteria.dissolution.details.push('BCS II — паст эришлик'); }
    else if (ai.bcsClass === 'IV') { dissScore = 0.4; criteria.dissolution.details.push('BCS IV — паст эришлик ва ўтувчанлик'); }
    excipients.forEach(exc => {
        if (exc.data.dissolutionEffect) {
            const eff = exc.data.dissolutionEffect;
            dissScore += (eff - 0.5) * 0.15;
            if (eff >= 0.7) criteria.dissolution.details.push(`${exc.data.nameUz || exc.data.name} — эришни яхшилайди`);
        }
    });
    criteria.dissolution.score = Math.max(0, Math.min(1, dissScore));

    // === DISINTEGRATION ===
    let disintScore = 0.6;
    const disintTime = form.properties?.disintegrationTime;
    if (disintTime) {
        const avg = (disintTime.min + disintTime.max) / 2;
        if (avg <= 10) { disintScore = 0.9; criteria.disintegration.details.push(`Тез парчаланиш (${avg.toFixed(0)} дақ)`); }
        else if (avg <= 20) { disintScore = 0.7; criteria.disintegration.details.push(`Ўрта парчаланиш (${avg.toFixed(0)} дақ)`); }
        else { disintScore = 0.5; criteria.disintegration.details.push(`Секин парчаланиш (${avg.toFixed(0)} дақ)`); }
    }
    excipients.forEach(exc => {
        if (exc.data.disintegrationEffect) {
            disintScore += (exc.data.disintegrationEffect - 0.5) * 0.2;
            if (exc.data.disintegrationEffect >= 0.7) criteria.disintegration.details.push(`${exc.data.nameUz || exc.data.name} — парчаланишни тезлаштиради`);
        }
    });
    criteria.disintegration.score = Math.max(0, Math.min(1, disintScore));

    // === COMPRESSIBILITY ===
    let compScore = 0.6;
    let compCount = 0;
    excipients.forEach(exc => {
        if (exc.data.compressibility != null) {
            compScore += (exc.data.compressibility - 0.5) * 0.15 * (exc.amount / 30);
            compCount++;
            if (exc.data.compressibility >= 0.7) criteria.compressibility.details.push(`${exc.data.nameUz || exc.data.name} — яхши прессланувчанлик`);
            if (exc.data.compressibility < 0.4) criteria.compressibility.details.push(`${exc.data.nameUz || exc.data.name} — паст прессланувчанлик`);
        }
    });
    if (compCount === 0) criteria.compressibility.details.push('Прессланувчанликка таъсир қилувчи модда йўқ');
    criteria.compressibility.score = Math.max(0, Math.min(1, compScore));

    // === FLOWABILITY ===
    let flowScore = 0.55;
    let flowCount = 0;
    excipients.forEach(exc => {
        if (exc.data.flowability != null) {
            flowScore += (exc.data.flowability - 0.5) * 0.15 * (exc.amount / 30);
            flowCount++;
            if (exc.data.flowability >= 0.7) criteria.flowability.details.push(`${exc.data.nameUz || exc.data.name} — яхши сочилувчанлик`);
            if (exc.data.flowability < 0.4) criteria.flowability.details.push(`${exc.data.nameUz || exc.data.name} — паст сочилувчанлик`);
        }
    });
    if (flowCount === 0) criteria.flowability.details.push('Сочилувчанликка таъсир қилувчи модда йўқ');
    criteria.flowability.score = Math.max(0, Math.min(1, flowScore));

    // === COATING QUALITY ===
    let coatScore = form.requiresCoating ? 0.4 : 0.85;
    if (form.requiresCoating) {
        if (coating.length > 0) {
            coatScore = 0.65;
            criteria.coatingQuality.details.push(`${coating.length} та қобиқ модда танланган`);
            coating.forEach(c => {
                if (c.data.stabilityContribution) {
                    coatScore += c.data.stabilityContribution * 0.1;
                    criteria.coatingQuality.details.push(`${c.data.nameUz || c.data.name} — барқарорликка ҳисса`);
                }
            });
        } else {
            criteria.coatingQuality.details.push('⚠️ Қобиқ керак, лекин модда танланмаган');
        }
    } else {
        criteria.coatingQuality.details.push('Бу дори шакли учун қобиқ талаб қилинмайди');
    }
    criteria.coatingQuality.score = Math.max(0, Math.min(1, coatScore));

    // === STABILITY ===
    let stabScore = 0.6;
    excipients.forEach(exc => {
        if (exc.data.stabilityContribution) {
            stabScore += exc.data.stabilityContribution * 0.08;
            if (exc.data.stabilityContribution >= 0.6) criteria.stability.details.push(`${exc.data.nameUz || exc.data.name} — барқарорликни оширади`);
        }
        if (exc.data.hygroscopicity === 'Юқори' || exc.data.hygroscopicity === 'High') {
            stabScore -= 0.05;
            criteria.stability.details.push(`⚠️ ${exc.data.nameUz || exc.data.name} — гигроскопик`);
        }
    });
    coating.forEach(c => {
        if (c.data.stabilityContribution) stabScore += c.data.stabilityContribution * 0.06;
    });
    if (criteria.stability.details.length === 0) criteria.stability.details.push('Барқарорлик бўйича маълумот чекланган');
    criteria.stability.score = Math.max(0, Math.min(1, stabScore));

    // === BIOAVAILABILITY POTENTIAL ===
    let bioScore = (ai.bioavailability || 50) / 100;
    criteria.bioavailabilityPotential.details.push(`Фаол модда биомавжудлиги: ${ai.bioavailability || '~50'}%`);
    if (ai.bcsClass) criteria.bioavailabilityPotential.details.push(`BCS ${ai.bcsClass} синфи`);
    excipients.forEach(exc => {
        if (exc.data.dissolutionEffect && exc.data.dissolutionEffect >= 0.7) {
            bioScore += 0.03;
            criteria.bioavailabilityPotential.details.push(`${exc.data.nameUz || exc.data.name} — биомавжудликни оширади`);
        }
    });
    criteria.bioavailabilityPotential.score = Math.max(0, Math.min(1, bioScore));

    // === SAFETY ===
    let safeScore = 0.8;
    criteria.safety.details.push('Фармакопея талабларига мосликни текшириш керак');
    excipients.forEach(exc => {
        if (exc.data.fdaApproved === false) {
            safeScore -= 0.1;
            criteria.safety.details.push(`⚠️ ${exc.data.nameUz || exc.data.name} — FDA тасдиқланмаган`);
        }
        if (exc.data.toxicity && exc.data.toxicity > 0.3) {
            safeScore -= 0.05;
        }
    });
    if (safeScore >= 0.75) criteria.safety.details.push('✅ Барча моддалар хавфсиз');
    criteria.safety.score = Math.max(0, Math.min(1, safeScore));

    // Умумий балл
    let totalScore = 0;
    Object.values(criteria).forEach(c => {
        totalScore += c.score * c.weight;
    });
    totalScore = Math.round(totalScore * 100);

    return {
        criteria,
        totalScore,
        grade: getGrade(totalScore)
    };
}

/**
 * Технологик тавсиялар
 */
function generateTechRecommendations(tech, form, excipients, coating) {
    const recs = [];
    const c = tech.criteria;

    if (c.dissolution.score < 0.6) recs.push('💡 Эриш профилини яхшилаш учун суперпарчаловчи ёки сулфактант қўшинг');
    if (c.disintegration.score < 0.6) recs.push('💡 Парчаланиш вақтини камайтириш учун кроскармелоза натрий ёки крос-повидон қўшинг');
    if (c.compressibility.score < 0.55) recs.push('💡 Прессланувчанликни оширувчи моддалар қўшинг (МКЦ, кальций фосфат)');
    if (c.flowability.score < 0.55) recs.push('💡 Сочилувчанликни яхшилаш учун глидант қўшинг (кремний диоксиди, тальк)');
    if (c.coatingQuality.score < 0.5 && form.requiresCoating) recs.push('💡 Қобиқ моддалари қўшинг (HPMC, PVA, ТЕС)');
    if (c.stability.score < 0.6) recs.push('💡 Барқарорликни оширувчи моддалар ёки антиоксидантлар қўшинг');
    if (c.bioavailabilityPotential.score < 0.6) recs.push('💡 Биомавжудликни оширувчи ёрдамчи моддалар танланг');
    if (c.safety.score < 0.7) recs.push('⚠️ Хавфсизлик кўрсаткичларини текшириб, FDA тасдиқланган моддалардан фойдаланинг');

    if (excipients.length < 3) recs.push('📊 Камида 3-4 та ёрдамчи модда қўшиш тавсия қилинади');
    if (form.requiresCoating && coating.length === 0) recs.push('🛡️ Қобиқли дори шакли учун қобиқ таркибини танланг');

    if (recs.length === 0) recs.push('✅ Технологик параметрлар яхши мувозанатланган — жиддий таклифлар йўқ');

    return recs;
}
