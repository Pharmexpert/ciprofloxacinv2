/**
 * ===============================================================================
 * DOSAGE FORMS DATABASE — Дори шакллари базаси
 * ===============================================================================
 * 
 * Тайёр дори тури модули учун:
 * - Дори шакллари (таблетка, капсула, сироп ва ҳ.к.)
 * - Тайёр дори турлари базаси (FINISHED_DOSAGE_DB)
 * - localStorage утилиталар
 * ===============================================================================
 */

const DOSAGE_FORM_CATEGORIES = {
    SOLID: { name: 'Қаттиқ дори шакллари', icon: '💊' },
    SOFT: { name: 'Юмшоқ дори шакллари', icon: '🧴' },
    LIQUID: { name: 'Суюқ дори шакллари', icon: '💧' },
    OTHER: { name: 'Бошқа дори шакллари', icon: '📦' }
};

const DOSAGE_FORMS = {
    // ==================== ҚАТТИҚ ====================
    'FILM_COATED_TABLET': {
        id: 'FILM_COATED_TABLET',
        name: 'Қобиқ билан қопланган таблетка',
        nameEn: 'Film-Coated Tablet',
        category: 'SOLID',
        icon: '💊',
        requiresCoating: true,
        description: 'Плёнкали қобиқ билан қопланган таблетка. Қобиқ ҳимоя, маскировка ёки модификацияланган чиқариш учун.',
        properties: {
            disintegrationTime: { min: 15, max: 30, unit: 'дақиқа' },
            absorptionDelay: 10, // дақиқа — қобиқ парчаланиш вақти
            typicalWeight: { min: 200, max: 800, unit: 'мг' }
        }
    },
    'PLAIN_TABLET': {
        id: 'PLAIN_TABLET',
        name: 'Оддий таблетка',
        nameEn: 'Plain Tablet',
        category: 'SOLID',
        icon: '⬜',
        requiresCoating: false,
        description: 'Қобиқсиз оддий прессланган таблетка.',
        properties: {
            disintegrationTime: { min: 5, max: 15, unit: 'дақиқа' },
            absorptionDelay: 0,
            typicalWeight: { min: 100, max: 600, unit: 'мг' }
        }
    },
    'EXTENDED_RELEASE_TABLET': {
        id: 'EXTENDED_RELEASE_TABLET',
        name: 'Таъсири узайтирилган таблетка',
        nameEn: 'Extended-Release Tablet',
        category: 'SOLID',
        icon: '⏳',
        requiresCoating: true,
        description: 'Дори модда секин-аста чиқарилади. Кунига 1-2 марта қабул.',
        properties: {
            disintegrationTime: { min: 60, max: 480, unit: 'дақиқа' },
            absorptionDelay: 30,
            typicalWeight: { min: 300, max: 1000, unit: 'мг' },
            releaseType: 'sustained'
        }
    },
    'ENTERIC_COATED_TABLET': {
        id: 'ENTERIC_COATED_TABLET',
        name: 'Ичак эритмали қобиқли таблетка',
        nameEn: 'Enteric-Coated Tablet',
        category: 'SOLID',
        icon: '🛡️',
        requiresCoating: true,
        description: 'Ошқозондан ўтиб ичакда парчаланади. pH-га боғлиқ қобиқ.',
        properties: {
            disintegrationTime: { min: 45, max: 120, unit: 'дақиқа' },
            absorptionDelay: 60,
            typicalWeight: { min: 200, max: 700, unit: 'мг' },
            releaseType: 'delayed'
        }
    },
    'LAYERED_TABLET': {
        id: 'LAYERED_TABLET',
        name: 'Қатламли таблетка',
        nameEn: 'Layered Tablet',
        category: 'SOLID',
        icon: '📚',
        requiresCoating: false,
        description: 'Бир нечта қатламдан иборат. Ҳар хил дори моддалари ёки кетма-кет чиқариш.',
        properties: {
            disintegrationTime: { min: 15, max: 60, unit: 'дақиқа' },
            absorptionDelay: 5,
            typicalWeight: { min: 300, max: 900, unit: 'мг' }
        }
    },
    'SUBLINGUAL_TABLET': {
        id: 'SUBLINGUAL_TABLET',
        name: 'Тил остига қўйиладиган таблетка',
        nameEn: 'Sublingual Tablet',
        category: 'SOLID',
        icon: '👅',
        requiresCoating: false,
        description: 'Тил остида тез эрийди, ошқозон-ичакни четлаб ўтади.',
        properties: {
            disintegrationTime: { min: 0.5, max: 3, unit: 'дақиқа' },
            absorptionDelay: 0,
            typicalWeight: { min: 10, max: 100, unit: 'мг' },
            absorptionRoute: 'sublingual'
        }
    },
    'EFFERVESCENT_TABLET': {
        id: 'EFFERVESCENT_TABLET',
        name: 'Эффервесцент таблетка',
        nameEn: 'Effervescent Tablet',
        category: 'SOLID',
        icon: '🫧',
        requiresCoating: false,
        description: 'Сувда газ чиқариб эрийди. Тез сўрилиш.',
        properties: {
            disintegrationTime: { min: 1, max: 5, unit: 'дақиқа' },
            absorptionDelay: 0,
            typicalWeight: { min: 1000, max: 5000, unit: 'мг' }
        }
    },
    'HARD_CAPSULE': {
        id: 'HARD_CAPSULE',
        name: 'Қаттиқ капсула',
        nameEn: 'Hard Capsule',
        category: 'SOLID',
        icon: '💊',
        requiresCoating: false,
        description: 'Желатин ёки HPMC қобиқли қаттиқ капсула. Кукун ёки гранула тўлдирилади.',
        properties: {
            disintegrationTime: { min: 5, max: 20, unit: 'дақиқа' },
            absorptionDelay: 5,
            typicalWeight: { min: 100, max: 800, unit: 'мг' }
        }
    },
    'SOFT_CAPSULE': {
        id: 'SOFT_CAPSULE',
        name: 'Юмшоқ капсула',
        nameEn: 'Soft Capsule',
        category: 'SOLID',
        icon: '🟡',
        requiresCoating: false,
        description: 'Юмшоқ желатин капсула. Мой эритмалари ёки суспензиялар учун.',
        properties: {
            disintegrationTime: { min: 5, max: 15, unit: 'дақиқа' },
            absorptionDelay: 3,
            typicalWeight: { min: 200, max: 1500, unit: 'мг' }
        }
    },
    'GRANULES': {
        id: 'GRANULES',
        name: 'Гранула',
        nameEn: 'Granules',
        category: 'SOLID',
        icon: '🔘',
        requiresCoating: false,
        description: 'Бевосита истеъмол ёки суспензия тайёрлаш учун гранулалар.',
        properties: {
            disintegrationTime: { min: 2, max: 10, unit: 'дақиқа' },
            absorptionDelay: 0,
            typicalWeight: { min: 500, max: 5000, unit: 'мг' }
        }
    },
    'POWDER': {
        id: 'POWDER',
        name: 'Кукун',
        nameEn: 'Powder',
        category: 'SOLID',
        icon: '🧂',
        requiresCoating: false,
        description: 'Оғиз орқали ёки ташқи қўлланиш учун кукун.',
        properties: {
            disintegrationTime: { min: 0, max: 2, unit: 'дақиқа' },
            absorptionDelay: 0,
            typicalWeight: { min: 100, max: 10000, unit: 'мг' }
        }
    },

    // ==================== ЮМШОҚ ====================
    'OINTMENT': {
        id: 'OINTMENT',
        name: 'Малҳам (Мазь)',
        nameEn: 'Ointment',
        category: 'SOFT',
        icon: '🧴',
        requiresCoating: false,
        description: 'Ёғли асосли юмшоқ дори шакли. Ташқи қўлланиш.',
        properties: {
            absorptionRoute: 'topical',
            absorptionDelay: 15
        }
    },
    'CREAM': {
        id: 'CREAM',
        name: 'Крем',
        nameEn: 'Cream',
        category: 'SOFT',
        icon: '🫙',
        requiresCoating: false,
        description: 'Эмульсия асосли юмшоқ дори шакли.',
        properties: {
            absorptionRoute: 'topical',
            absorptionDelay: 10
        }
    },
    'GEL': {
        id: 'GEL',
        name: 'Гель',
        nameEn: 'Gel',
        category: 'SOFT',
        icon: '💎',
        requiresCoating: false,
        description: 'Сувли ёки спиртли гель.',
        properties: {
            absorptionRoute: 'topical',
            absorptionDelay: 5
        }
    },
    'SUPPOSITORY': {
        id: 'SUPPOSITORY',
        name: 'Суппозиторий',
        nameEn: 'Suppository',
        category: 'SOFT',
        icon: '🔺',
        requiresCoating: false,
        description: 'Ректал ёки вагинал суппозиторий.',
        properties: {
            disintegrationTime: { min: 10, max: 30, unit: 'дақиқа' },
            absorptionRoute: 'rectal',
            absorptionDelay: 10
        }
    },

    // ==================== СУЮҚ ====================
    'SYRUP': {
        id: 'SYRUP',
        name: 'Сироп',
        nameEn: 'Syrup',
        category: 'LIQUID',
        icon: '🍯',
        requiresCoating: false,
        description: 'Ширин суюқ дори шакли. Болалар учун қулай.',
        properties: {
            absorptionDelay: 0,
            absorptionRoute: 'oral'
        }
    },
    'SUSPENSION': {
        id: 'SUSPENSION',
        name: 'Суспензия',
        nameEn: 'Suspension',
        category: 'LIQUID',
        icon: '🧪',
        requiresCoating: false,
        description: 'Суюқликда тарқалган қаттиқ заррачалар.',
        properties: {
            absorptionDelay: 2,
            absorptionRoute: 'oral'
        }
    },
    'EMULSION': {
        id: 'EMULSION',
        name: 'Эмульсия',
        nameEn: 'Emulsion',
        category: 'LIQUID',
        icon: '🥛',
        requiresCoating: false,
        description: 'Мой-сув ёки сув-мой эмульсияси.',
        properties: {
            absorptionDelay: 3,
            absorptionRoute: 'oral'
        }
    },

    // ==================== БОШҚА ====================
    'INJECTION': {
        id: 'INJECTION',
        name: 'Инъекция',
        nameEn: 'Injection',
        category: 'OTHER',
        icon: '💉',
        requiresCoating: false,
        description: 'Вена ичи, мушак ичи ёки тери остига инъекция.',
        properties: {
            absorptionDelay: 0,
            absorptionRoute: 'parenteral'
        }
    },
    'PATCH': {
        id: 'PATCH',
        name: 'Трансдермал пластир',
        nameEn: 'Transdermal Patch',
        category: 'OTHER',
        icon: '🩹',
        requiresCoating: false,
        description: 'Тери орқали дори модда аста-секин чиқарилади.',
        properties: {
            absorptionDelay: 60,
            absorptionRoute: 'transdermal',
            releaseType: 'sustained'
        }
    },
    'INHALER': {
        id: 'INHALER',
        name: 'Ингалятор',
        nameEn: 'Inhaler',
        category: 'OTHER',
        icon: '🌬️',
        requiresCoating: false,
        description: 'Нафас орқали ўпкага етказиш.',
        properties: {
            absorptionDelay: 1,
            absorptionRoute: 'pulmonary'
        }
    }
};

// ==================== ТАЙЁР ДОРИ ТУРИ БАЗАСИ ====================

let FINISHED_DOSAGE_DB = {};

/**
 * localStorage дан тайёр дори турларини юклаш
 */
function loadFinishedDosageForms() {
    try {
        const saved = localStorage.getItem('finishedDosageForms');
        if (saved) {
            FINISHED_DOSAGE_DB = JSON.parse(saved);
        }
    } catch (e) {
        console.warn('Тайёр дори турлари юклашда хатолик:', e);
    }
}

/**
 * Тайёр дори турини localStorage га сақлаш
 */
function saveFinishedDosageToStorage() {
    try {
        localStorage.setItem('finishedDosageForms', JSON.stringify(FINISHED_DOSAGE_DB));
    } catch (e) {
        console.warn('Тайёр дори тури сақлашда хатолик:', e);
    }
}

// Дастлабки юклаш
loadFinishedDosageForms();

/**
 * FORMULATIONS_DB дан FINISHED_DOSAGE_DB ни автоматик тўлдириш
 * Фақат биринчи марта тўлдирилади
 */
function seedFinishedDosageFromFormulations() {
    if (typeof FORMULATIONS_DB === 'undefined') return;

    // Формуляция асосли ёзувлар мавжудлигини текшириш
    const hasFormulationSeeded = Object.keys(FINISHED_DOSAGE_DB).some(k => k.startsWith('FORM_'));
    if (hasFormulationSeeded) return; // аллақачон тўлдирилган

    const typeMap = {
        'film-coated': 'FILM_COATED_TABLET',
        'plain': 'PLAIN_TABLET',
        'extended-release': 'EXTENDED_RELEASE_TABLET',
        'enteric-coated': 'ENTERIC_COATED_TABLET'
    };

    FORMULATIONS_DB.forEach(form => {
        const dosageFormId = typeMap[form.type] || 'FILM_COATED_TABLET';
        // Асосий доза (биринчи дозани олиб, энг кўп таркалганини танлаймиз)
        const primaryDose = form.doses.includes(500) ? 500 : form.doses[0];

        const id = `FORM_${form.id}`;
        FINISHED_DOSAGE_DB[id] = {
            id,
            name: form.name,
            dosageFormId,
            activeIngredientId: form.activeIngredientId || 'CIPROFLOXACIN_HCL',
            dose: primaryDose,
            manufacturer: form.manufacturer || '',
            ndNumber: form.ndNumber || '',
            source: form.source || '',
            formulationId: form.id,
            excipients: (form.core || []).map(e => ({ id: e.excipientId, amount: e.amount })),
            coatingMaterials: (form.coating || []).map(e => ({ id: e.excipientId, amount: e.amount })),
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
    });

    saveFinishedDosageToStorage();
    console.log(`✅ ${FORMULATIONS_DB.length} та формуляция → Тайёр дори тури базасига қўшилди`);
}

// Формуляциялардан тўлдириш
seedFinishedDosageFromFormulations();
