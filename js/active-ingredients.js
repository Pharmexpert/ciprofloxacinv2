/**
 * ===============================================================================
 * ACTIVE INGREDIENTS KNOWLEDGE BASE — Фаол моддалар билимлар базаси
 * ===============================================================================
 * 
 * Ҳар бир фаол модда учун:
 * - Физик-кимёвий хоссалар (мол. масса, pKa, эришлик, logP)
 * - Биофармацевтик хоссалар (BCS синф, биомавжудлик, шимилиш жойи)
 * - Барқарорлик профили (ёруғлик, ҳарорат, намлик, pH)
 * - Фармакологик маълумотлар (тоифа, таъсир механизми)
 * 
 * Манбалар: PhEur, USP, Martindale, Clarke's Analysis
 * ===============================================================================
 */

const ACTIVE_INGREDIENT_CATEGORIES = {
    ANTIBIOTIC: { name: 'Антибиотик', nameEn: 'Антибиотик', icon: '💊' },
    ANTIFUNGAL: { name: 'Антифунгал', nameEn: 'Антифунгал', icon: '🍄' },
    NSAID: { name: 'НПВС', nameEn: 'НПВС', icon: '🔥' },
    ANALGESIC: { name: 'Анальгетик', nameEn: 'Анальгетик', icon: '💉' },
    ANTIHYPERTENSIVE: { name: 'Антигипертензив', nameEn: 'Антигипертензив', icon: '❤️' },
    ANTIDIABETIC: { name: 'Антидиабетик', nameEn: 'Антидиабетик', icon: '🩸' },
    ANTIHISTAMINE: { name: 'Антигистамин', nameEn: 'Антигистамин', icon: '🤧' },
    GI_AGENT: { name: 'ОИТ препарати', nameEn: 'ОИТ препарати', icon: '🫁' },
    CARDIOVASCULAR: { name: 'Кардиоваскуляр', nameEn: 'Кардиоваскуляр', icon: '🫀' },
    OTHER: { name: 'Бошқа', nameEn: 'Бошқа', icon: '📦' }
};

/**
 * Асосий фаол моддалар базаси
 * Ҳар бир модда учун илмий асосланган маълумотлар
 */
const ACTIVE_INGREDIENTS_DB = {

    // ==================== АНТИБИОТИКЛАР ====================

    'CIPROFLOXACIN_HCL': {
        id: 'CIPROFLOXACIN_HCL',
        name: 'Ciprofloxacin Hydrochloride',
        nameRu: 'Ципрофлоксацина гидрохлорид',
        nameUz: 'Ципрофлоксацин гидрохлорид',
        casNumber: '86393-32-0',
        categories: ['ANTIBIOTIC'],
        molecularWeight: 385.82,
        empiricalFormula: 'C₁₇H₁₈FN₃O₃·HCl·H₂O',
        bcsClass: 'IV',
        bcsDescription: 'Паст эришлик, паст ўтказувчанлик (pH > 6 да); III (pH < 6 da)',
        pKa: [6.09, 8.74],
        logP: 0.28,
        meltingPoint: { min: 255, max: 257, unit: '°C' },
        solubility: {
            water: '30 мг/мл (pH 1); 15 мг/мл (pH 4); 1.4 мг/мл (pH 7)',
            ethanol: 'Кам эрийди',
            value_pH1: 30,
            value_pH4: 15,
            value_pH7: 1.4,
            description: 'pH-боғлиқ эришлик. Кислотали муҳитда яхши, ишқорийда ёмон эрийди.'
        },
        density: { true: 1.45 },
        particleSize: { mean: 15, range: [5, 50] },
        moistureContent: { max: 11.0, typical: 8.5 },
        hygroscopicity: 'Ўрта',
        pH: { range: [3.0, 4.5], typical: 3.8 },
        doses: [250, 500, 750],
        halfLife: '4 соат',
        bioavailability: 75,
        bioavailabilityRange: '70-80%',
        absorptionSite: 'Проксимал ингичка ичак',
        therapeuticCategory: 'Фторхинолон антибиотик',
        mechanismOfAction: 'ДНК-гираза ва топоизомераза IV ингибитори',
        stability: {
            light: 'Ёруғликка сезгир (фотодеградация)',
            heat: '40°C/75% RH да 6 ойгача барқарор',
            humidity: 'Намликка ўрта сезувчанлик',
            pH_stability: 'pH 3-5 оралиғида энг барқарор',
            shelfLife: '24 ой (25°C/60% RH)'
        },
        compatibilityProfile: {
            mcc: 0.95,
            lactose: 0.80,
            starch: 0.88,
            crospovidone: 0.92,
            croscarmellose: 0.90,
            magnesiumStearate: 0.75,
            sodium_stearyl_fumarate: 0.90,
            hpmc: 0.95,
            pva: 0.93,
            talc: 0.92,
            titanium_dioxide: 0.95,
            description: 'Кальций тузлари билан хелат ҳосил қилиши мумкин!'
        },
        pharmacopoeiaRef: 'PhEur 11.0/0888; USP-NF',
        description: 'Кенг спектрли фторхинолон антибиотик. BCS IV синфига мансуб — pH-боғлиқ эришлик ва ўрта ўтказувчанлик.'
    },

    'NYSTATIN': {
        id: 'NYSTATIN',
        name: 'Nystatin',
        nameRu: 'Нистатин',
        nameUz: 'Нистатин',
        casNumber: '1400-61-9',
        categories: ['ANTIFUNGAL'],
        molecularWeight: 926.09,
        empiricalFormula: 'C₄₇H₇₅NO₁₇',
        bcsClass: 'IV',
        bcsDescription: 'Жуда паст эришлик, жуда паст ўтказувчанлик',
        pKa: [4.5, 8.5],
        logP: -0.47,
        meltingPoint: { min: 160, max: 165, unit: '°C (парчаланиш)' },
        solubility: {
            water: '4 мг/мл (суспензия)',
            ethanol: 'Кам (2 мг/мл)',
            value_pH1: 4,
            value_pH4: 4,
            value_pH7: 0.5,
            description: 'Амфотер полиен — сувда деярли эримайди, ДМСО да яхши эрийди.'
        },
        density: { true: 1.38 },
        particleSize: { mean: 10, range: [2, 30] },
        moistureContent: { max: 5.0, typical: 3.0 },
        hygroscopicity: 'Ўрта',
        pH: { range: [6.0, 7.5], typical: 6.8 },
        doses: [250000, 500000],
        halfLife: 'Орал — шимилмайди',
        bioavailability: 0,
        bioavailabilityRange: '~0% (оғиз орқали шимилмайди)',
        absorptionSite: 'Шимилмайди — маҳаллий таъсир',
        therapeuticCategory: 'Полиен антифунгал',
        mechanismOfAction: 'Эргостерол билан боғланиб замбуруғ ҳужайра мембранаси ўтказувчанлигини бузади',
        stability: {
            light: 'Ёруғликка жуда сезгир',
            heat: '50°C дан юқорида парчаланади',
            humidity: 'Намликка сезгир',
            pH_stability: 'pH 6-8 оралиғида энг барқарор',
            shelfLife: '24 ой (2-8°C, қоронғу жойда)'
        },
        compatibilityProfile: {
            mcc: 0.90,
            lactose: 0.85,
            starch: 0.88,
            crospovidone: 0.85,
            croscarmellose: 0.85,
            magnesiumStearate: 0.80,
            sodium_stearyl_fumarate: 0.82,
            hpmc: 0.88,
            pva: 0.85,
            talc: 0.90,
            titanium_dioxide: 0.92,
            description: 'Оксидловчи моддалар ва ёруғликдан ҳимоя зарур.'
        },
        pharmacopoeiaRef: 'PhEur 11.0/0517; USP-NF',
        description: 'Полиен антифунгал антибиотик. BCS IV — деярли шимилмайди, маҳаллий ОИТ таъсири учун ишлатилади.'
    }
};

// ==================== ЁРДАМЧИ ФУНКЦИЯЛАР ====================

/**
 * localStorage дан фойдаланувчи қўшган фаол моддаларни юклаш
 */
function loadCustomActiveIngredients() {
    try {
        const saved = localStorage.getItem('customActiveIngredients');
        if (saved) {
            const custom = JSON.parse(saved);
            Object.assign(ACTIVE_INGREDIENTS_DB, custom);
        }
    } catch (e) {
        console.warn('Фаол моддалар localStorage дан юклашда хатолик:', e);
    }
}

/**
 * localStorage дан фойдаланувчи қўшган ёрдамчи моддаларни юклаш
 */
function loadCustomExcipients() {
    try {
        const saved = localStorage.getItem('customExcipients');
        if (saved) {
            const custom = JSON.parse(saved);
            Object.assign(EXCIPIENTS_DB, custom);
        }
    } catch (e) {
        console.warn('Ёрдамчи моддалар localStorage дан юклашда хатолик:', e);
    }
}

/**
 * Фаол модда маълумотларини localStorage га сақлаш
 */
function saveActiveIngredientToStorage(id, data) {
    try {
        const saved = JSON.parse(localStorage.getItem('customActiveIngredients') || '{}');
        saved[id] = data;
        localStorage.setItem('customActiveIngredients', JSON.stringify(saved));
    } catch (e) {
        console.warn('Фаол модда сақлашда хатолик:', e);
    }
}

/**
 * Ёрдамчи модда маълумотларини localStorage га сақлаш
 */
function saveExcipientToStorage(id, data) {
    try {
        const saved = JSON.parse(localStorage.getItem('customExcipients') || '{}');
        saved[id] = data;
        localStorage.setItem('customExcipients', JSON.stringify(saved));
    } catch (e) {
        console.warn('Ёрдамчи модда сақлашда хатолик:', e);
    }
}

// Дастлабки юклаш
loadCustomActiveIngredients();
loadCustomExcipients();

// Export
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { ACTIVE_INGREDIENT_CATEGORIES, ACTIVE_INGREDIENTS_DB };
}
