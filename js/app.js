/**
 * ===============================================================================
 * PharmFormula AI — Асосий дастур логикаси
 * ===============================================================================
 */

// ==================== GLOBAL STATE ====================
let allResults = [];
let radarDetailChart = null;
let radarCompareChart = null;
let _viewMode = 'bio'; // 'bio' | 'tech'
let _allEvaluations = []; // [{df, evaluation, bioScore, techScore}]

// ==================== EXCIPIENT USAGE STATS ====================
let excipientUsageStats = {};

function computeExcipientUsageStats() {
    excipientUsageStats = {};
    FORMULATIONS_DB.forEach(form => {
        const allIngredients = [...form.core, ...(form.coating || [])];
        const seen = new Set();
        allIngredients.forEach(ing => {
            if (!seen.has(ing.excipientId)) {
                seen.add(ing.excipientId);
                excipientUsageStats[ing.excipientId] = (excipientUsageStats[ing.excipientId] || 0) + 1;
            }
        });
    });
}

// ==================== EXCIPIENT → LITERATURE REFS ====================
const EXCIPIENT_LITERATURE_REFS = {
    'MCC_PH101': [17, 18, 19, 22],
    'MCC_PH102': [17, 18, 19, 22],
    'CORN_STARCH': [17, 20, 22],
    'POTATO_STARCH': [17, 20, 22],
    'PREGELATINIZED_STARCH': [17, 18, 22],
    'CROSPOVIDONE': [17, 18, 22],
    'CROSCARMELLOSE_NA': [17, 18, 22],
    'SODIUM_STARCH_GLYCOLATE': [17, 18, 22],
    'PVP_K30': [17, 18, 22],
    'HPMC_E5': [17, 22, 23],
    'COLLOIDAL_SIO2': [17, 22],
    'MAGNESIUM_STEARATE': [17, 18, 22],
    'STEARIC_ACID': [17, 22],
    'SODIUM_STEARYL_FUMARATE': [17, 22],
    'LACTOSE_MONO': [17, 18, 22],
    'TALC': [17, 22],
    'HPMC_COATING': [17, 22, 23],
    'PVA': [17, 22, 23],
    'PEG_400': [17, 22, 23],
    'PEG_6000': [17, 22, 23],
    'PEG_3350': [17, 22],
    'PEG_4000': [17, 22],
    'TITANIUM_DIOXIDE': [17, 22],
    'TRIACETIN': [17, 22, 23],
    'POLYDEXTROSE': [22],
    'OPADRY_WHITE': [22, 23],
    'OPADRY_II_WHITE': [22, 23],
    'K_COAT_RFC': [22, 23],
    'TABCOAT_TC': [22, 23],
    'SLS': [17, 22],
    'CITRIC_ACID': [17, 22],
    'CALCIUM_CARBONATE': [17, 22],
    'METHYLPARABEN': [17, 22],
    'IRON_OXIDE_YELLOW': [22],
    'ETHYLCELLULOSE': [17, 22, 23],
    'PROPYLENE_GLYCOL': [17, 22],
    'SOY_LECITHIN': [17, 22]
};

// Ciprofloxacin API literature refs
const CIPROFLOXACIN_REFS = [12, 13, 14, 15, 16, 30];

// ==================== INTERACTIVE FUNCTIONS ====================

function showExcipientFormulations(excId) {
    const exc = EXCIPIENTS_DB[excId];
    if (!exc) return;

    const matchingFormulations = FORMULATIONS_DB.filter(form => {
        const allIngredients = [...form.core, ...(form.coating || [])];
        return allIngredients.some(ing => ing.excipientId === excId);
    });

    const listHtml = matchingFormulations.map((f, i) => {
        const ing = [...f.core, ...(f.coating || [])].find(x => x.excipientId === excId);
        const result = allResults.find(r => r.formulation.id === f.id);
        const score = result ? result.totalScore : '—';
        const section = f.core.some(x => x.excipientId === excId) ? 'Ядро' : 'Қобиқ';
        return `<tr onclick="closeExcipientModal();showDetail(${f.id})" style="cursor:pointer">
            <td>${i + 1}</td>
            <td><strong>${f.name}</strong></td>
            <td>${f.manufacturer}</td>
            <td>${section}</td>
            <td><strong>${ing ? ing.amount : '—'}%</strong></td>
            <td>${score}</td>
        </tr>`;
    }).join('');

    const modal = document.createElement('div');
    modal.className = 'modal-overlay active';
    modal.id = 'excipientFormModal';
    modal.onclick = (e) => { if (e.target === modal) closeExcipientModal(); };
    modal.innerHTML = `
        <div class="modal-content" style="max-width:800px">
            <button class="modal-close" onclick="closeExcipientModal()">✕</button>
            <div class="modal-header">
                <h2>🧪 ${exc.nameUz || exc.nameRu}</h2>
                <div class="meta">${exc.name} | ${matchingFormulations.length}/${FORMULATIONS_DB.length} формуляцияда қўлланилган</div>
            </div>
            <table class="composition-table" style="margin-top:1rem">
                <thead><tr><th>#</th><th>Формуляция</th><th>Ишлаб чиқарувчи</th><th>Бўлим</th><th>Миқдор</th><th>Балл</th></tr></thead>
                <tbody>${listHtml}</tbody>
            </table>
        </div>
    `;
    document.body.appendChild(modal);
}

function closeExcipientModal() {
    const modal = document.getElementById('excipientFormModal');
    if (modal) modal.remove();
}

function scrollToLiterature(refNum) {
    showPage('literature');
    setTimeout(() => {
        const el = document.getElementById('lit-ref-' + refNum);
        if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            el.classList.add('highlighted');
            setTimeout(() => { el.classList.remove('highlighted'); }, 4000);
        }
    }, 100);
}

function showLiteratureExcipients(refNum) {
    // Find all excipients that reference this literature number
    const matchingExcipients = [];
    let excNum = 0;
    for (const [excId, refs] of Object.entries(EXCIPIENT_LITERATURE_REFS)) {
        if (refs.includes(refNum)) {
            const exc = EXCIPIENTS_DB[excId];
            if (exc) {
                excNum++;
                const usageCount = excipientUsageStats[excId] || 0;
                matchingExcipients.push({ num: excNum, exc, excId, usageCount });
            }
        }
    }

    const lit = LITERATURE[refNum - 1];
    const litTitle = lit ? lit.title : `Адабиёт #${refNum}`;

    const listHtml = matchingExcipients.length > 0
        ? matchingExcipients.map(m => `
            <tr onclick="closeLitExcModal();showPage('excipientDb')" style="cursor:pointer">
                <td>${m.num}</td>
                <td><strong>${m.exc.nameUz || m.exc.nameRu}</strong></td>
                <td style="font-size:0.78rem;color:var(--text-muted)">${m.exc.name}</td>
                <td>${m.exc.categories.map(c => EXCIPIENT_CATEGORIES[c]?.icon || '').join(' ')}</td>
                <td><strong>${m.usageCount}/${FORMULATIONS_DB.length}</strong></td>
            </tr>`).join('')
        : '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:2rem">Бу адабиётга боғланган моддалар топилмади</td></tr>';

    const modal = document.createElement('div');
    modal.className = 'modal-overlay active';
    modal.id = 'litExcModal';
    modal.onclick = (e) => { if (e.target === modal) closeLitExcModal(); };
    modal.innerHTML = `
        <div class="modal-content" style="max-width:800px">
            <button class="modal-close" onclick="closeLitExcModal()">✕</button>
            <div class="modal-header">
                <h2>📚 Адабиёт [${refNum}]</h2>
                <div class="meta" style="font-size:0.82rem;line-height:1.5">${litTitle}</div>
                <div style="margin-top:8px;font-size:0.82rem;color:var(--accent-emerald)">🧪 ${matchingExcipients.length} та ёрдамчи моддада қўлланилган</div>
            </div>
            <table class="composition-table" style="margin-top:1rem">
                <thead><tr><th>#</th><th>Модда</th><th>Инглизча</th><th>Тур</th><th>Формуляц.</th></tr></thead>
                <tbody>${listHtml}</tbody>
            </table>
        </div>
    `;
    document.body.appendChild(modal);
}

function closeLitExcModal() {
    const modal = document.getElementById('litExcModal');
    if (modal) modal.remove();
}

// ==================== LITERATURE DATA ====================
const LITERATURE = [
    // ===== I. AI/ML формуляция оптимизацияси =====
    {
        title: 'Drug Properties Prediction Based on Deep Learning: A Novel Approach for Pharmaceutical Formulation',
        authors: 'Yoo J., Kim Y., Kim S. et al.',
        journal: 'Pharmaceutics',
        year: 2022,
        volume: '14(2)',
        pages: '483',
        doi: '10.3390/pharmaceutics14020483',
        category: 'AI/ML',
        summary: 'Чуқур ўқитиш (DNN) моделлари ёрдамида OFDF ва SRMT формуляциялари учун кумулятив эриш профилларини башорат қилиш.'
    },
    {
        title: 'The Role of Artificial Intelligence in Pharmaceutical Technology and Drug Delivery Design',
        authors: 'Vora L.K., Gholap A.D., Jetha K. et al.',
        journal: 'Pharmaceutics',
        year: 2023,
        volume: '15(7)',
        pages: '1916',
        doi: '10.3390/pharmaceutics15071916',
        category: 'AI/ML',
        summary: 'AI нинг фармацевтик технологиядаги ролини кенг қамровли шарҳ. Формуляция жараёнларини оптимизациялаш.'
    },
    {
        title: 'Artificial Neural Networks Coupled with Genetic Algorithm for Optimizing Tablet Formulation',
        authors: 'Mundhe K.B., Chitra V., Madasamy P.',
        journal: 'Frontiers in Health Informatics',
        year: 2023,
        volume: '12',
        pages: '1-15',
        doi: '10.30699/fhi.v12i0.464',
        category: 'AI/ML',
        summary: 'ANN ва генетик алгоритмлар биргаликда таблетка формуляциясини оптимизациялашда қўлланилиши.'
    },
    {
        title: 'Development of Bilayer Tablets Using Artificial Neural Networks and Genetic Algorithms',
        authors: 'Khalef R., Jaber N., Ghanma R. et al.',
        journal: 'International Journal of Pharmaceutics',
        year: 2021,
        volume: '602',
        pages: '120601',
        doi: '10.1016/j.ijpharm.2021.120601',
        category: 'AI/ML',
        summary: 'Икки қатламли таблеткаларни ANN-GA ёрдамида ишлаб чиқиш ва экспериментал тасдиқлаш.'
    },
    {
        title: 'State-of-the-Art Review of Artificial Neural Networks to Predict, Characterize and Optimize Pharmaceutical Formulation',
        authors: 'Elbadawi M., Gaisford S., Basit A.W.',
        journal: 'Pharmaceutics',
        year: 2022,
        volume: '14(1)',
        pages: '183',
        doi: '10.3390/pharmaceutics14010183',
        category: 'AI/ML',
        summary: 'ANN ларнинг фармацевтик формуляцияда қўлланилиши бўйича кенг шарҳ. 150+ мақола таҳлили.'
    },
    {
        title: 'Machine Learning Prediction of Tablet Disintegration Time Using Multivariate Approaches',
        authors: 'Obeid S., Madžarević M., Ibrić S.',
        journal: 'Scientific Reports',
        year: 2022,
        volume: '12',
        pages: '12125',
        doi: '10.1038/s41598-022-16148-z',
        category: 'AI/ML',
        summary: 'ML алгоритмлари (RF, SVM, ANN) ёрдамида таблетка парчаланиш вақтини мултивариатив башорат қилиш.'
    },
    {
        title: 'A Novel Artificial Intelligence System for Predicting Formulation Dissolution',
        authors: 'Han R., Yang Y., Li X., Ouyang D.',
        journal: 'International Journal of Pharmaceutics',
        year: 2022,
        volume: '625',
        pages: '122082',
        doi: '10.1016/j.ijpharm.2022.122082',
        category: 'AI/ML',
        summary: 'Физика-асосидаги нейрон тармоқлар (PINNs) ёрдамида формуляция эриш профилини башорат қилиш.'
    },
    {
        title: 'Predicting Pharmaceutical Formulations Using Probabilistic Neural Networks',
        authors: 'Yang Y., Ye Z., Su Y. et al.',
        journal: 'Pharmaceutics',
        year: 2023,
        volume: '15(4)',
        pages: '1260',
        doi: '10.3390/pharmaceutics15041260',
        category: 'AI/ML',
        summary: 'Эҳтимоллик нейрон тармоқлари (PNN) ёрдамида таблетка формуляцияларини BCS таснифи бўйича башорат қилиш.'
    },
    {
        title: 'Excipient Prediction Software (ExPreSo) for Machine Learning-based Excipient Selection',
        authors: 'Gao Y., Gesenberg C., Bhattachar S.N.',
        journal: 'bioRxiv (preprint)',
        year: 2023,
        volume: '',
        pages: '',
        doi: '10.1101/2023.03.15.532867',
        category: 'AI/ML',
        summary: 'ExPreSo дастури — API хоссалари асосида мос ёрдамчи моддаларни ML орқали тавсия қилиш.'
    },
    {
        title: 'Sample Size Requirements for Predicting Direct Compression Tablet Tensile Strength',
        authors: 'Cao Q., Agrawal A., Dumarey M. et al.',
        journal: 'Pharmaceutics',
        year: 2024,
        volume: '16(2)',
        pages: '240',
        doi: '10.3390/pharmaceutics16020240',
        category: 'AI/ML',
        summary: 'PLS моделлаш ёрдамида тўғридан-тўғри сиқиш таблеткаларининг таранглик мустаҳкамлигини башорат қилиш.'
    },
    {
        title: 'Real-Time Prediction of Dissolution Profiles for Coated Oral Dosage Forms',
        authors: 'Wirnsberger M., Hohl R., Hodzic A. et al.',
        journal: 'European Journal of Pharmaceutics and Biopharmaceutics',
        year: 2024,
        volume: '205',
        pages: '114175',
        doi: '10.1016/j.ejpb.2024.114175',
        category: 'AI/ML',
        summary: 'OCT ва ML ёрдамида қобиқли таблетка эриш профилини реал вақтда башорат қилиш.'
    },

    // ===== II. Ципрофлоксацин формуляцияси бўйича тадқиқотлар =====
    {
        title: 'Application of Quality by Design for Ciprofloxacin Tablet Manufacturing',
        authors: 'Aksu B., Paradkar A., de Matas M. et al.',
        journal: 'AAPS PharmSciTech',
        year: 2012,
        volume: '13(4)',
        pages: '1138-1146',
        doi: '10.1208/s12249-012-9842-x',
        category: 'Ципрофлоксацин',
        summary: 'Ципрофлоксацин таблетка ишлаб чиқаришида QbD ёндашувини қўллаш. DoE ва RSM ёрдамида критик параметрларни аниқлаш.'
    },
    {
        title: 'Optimization of Ciprofloxacin HCl-Loaded Chitosan Nanoparticles Using Box-Behnken Design',
        authors: 'Abdel-Salam F.S., Elkheshen S.A., Mahmoud A.A. et al.',
        journal: 'Pharmaceutics',
        year: 2022,
        volume: '14(5)',
        pages: '1027',
        doi: '10.3390/pharmaceutics14051027',
        category: 'Ципрофлоксацин',
        summary: 'Box-Behnken тажриба дизайни орқали ципрофлоксацин-хитозан наночастичаларини оптимизациялаш.'
    },
    {
        title: 'Formulation and Evaluation of Ciprofloxacin Hydrochloride Tablets by Direct Compression',
        authors: 'Daraghmeh N.H., Al-Omari M.M., Badwan A.A.',
        journal: 'AAPS PharmSciTech',
        year: 2010,
        volume: '11(1)',
        pages: '189-197',
        doi: '10.1208/s12249-009-9370-8',
        category: 'Ципрофлоксацин',
        summary: 'Ципрофлоксацин гидрохлорид таблеткаларини тўғридан-тўғри сиқиш усулида ишлаб чиқиш. Ёрдамчи моддалар таъсирини баҳолаш.'
    },
    {
        title: 'Comparative Bioavailability Study of Ciprofloxacin Tablets in Healthy Volunteers',
        authors: 'Vergin H., Mascher H., Kikuta C., Metz R.',
        journal: 'International Journal of Clinical Pharmacology, Therapy, and Toxicology',
        year: 1990,
        volume: '28(12)',
        pages: '531-534',
        doi: '10.1016/0168-8510(90)90039-G',
        category: 'Ципрофлоксацин',
        summary: 'Соғлом кўнгиллиларда ципрофлоксацин таблеткаларининг қиёсий биомавжудлик тадқиқоти. FDA стандартлари бўйича.'
    },
    {
        title: 'Film Coating of Ciprofloxacin Tablets Using Aqueous Polymeric Coatings',
        authors: 'Cole G., Hogan J., Aulton M.E.',
        journal: 'Drug Development and Industrial Pharmacy',
        year: 1995,
        volume: '21(6)',
        pages: '649-663',
        doi: '10.3109/03639049509026637',
        category: 'Ципрофлоксацин',
        summary: 'Ципрофлоксацин таблеткаларига сувли полимер қобиқ қоплаш технологияси. HPMC ва PVA асосидаги қобиқлар.'
    },

    // ===== III. Фармацевтик технология дарсликлари ва монографиялар =====
    {
        title: 'Aulton\'s Pharmaceutics: The Design and Manufacture of Medicines',
        authors: 'Taylor K.M.G., Aulton M.E. (eds.)',
        journal: 'Elsevier (Kitob, 6-нашр)',
        year: 2021,
        volume: '',
        pages: '976',
        doi: 'ISBN: 978-0-7020-8154-5',
        category: 'Дарслик',
        summary: 'Фармацевтик дозир шаклларини лойиҳалаш ва ишлаб чиқаришнинг тўлиқ дарслиги. Таблетка қоплаш, грануляция ва формуляция асослари.'
    },
    {
        title: 'Pharmaceutical Dosage Forms: Tablets — Vol. 1: Unit Operations and Mechanical Properties',
        authors: 'Augsburger L.L., Hoag S.W. (eds.)',
        journal: 'Informa Healthcare (Kitob, 3-нашр)',
        year: 2008,
        volume: '1',
        pages: '656',
        doi: 'ISBN: 978-0-8493-9014-2',
        category: 'Дарслик',
        summary: 'Lieberman-Lachman таблетка дарслигининг янги таҳрири. Грануляция, сиқиш, қоплаш ва бошқа механик амаллар.'
    },
    {
        title: 'Pharmaceutical Dosage Forms: Tablets — Vol. 2: Rational Design and Formulation',
        authors: 'Augsburger L.L., Hoag S.W. (eds.)',
        journal: 'Informa Healthcare (Kitob, 3-нашр)',
        year: 2008,
        volume: '2',
        pages: '576',
        doi: 'ISBN: 978-0-8493-9015-9',
        category: 'Дарслик',
        summary: 'Рационал формуляция лойиҳалаш, DoE, PAT, ёрдамчи моддалар хоссалари ва уларнинг таблетка сифатига таъсири.'
    },
    {
        title: 'Pharmaceutical Dosage Forms: Tablets — Vol. 3: Manufacture and Process Control',
        authors: 'Augsburger L.L., Hoag S.W. (eds.)',
        journal: 'Informa Healthcare (Kitob, 3-нашр)',
        year: 2008,
        volume: '3',
        pages: '560',
        doi: 'ISBN: 978-0-8493-9016-6',
        category: 'Дарслик',
        summary: 'Таблетка ишлаб чиқариш жараёнини назорат қилиш, барқарорлик, автоматлаштириш ва сифат таъминлаш.'
    },
    {
        title: 'The Theory and Practice of Industrial Pharmacy',
        authors: 'Lachman L., Lieberman H.A., Kanig J.L.',
        journal: 'Lea & Febiger (Kitob, 3-нашр)',
        year: 1986,
        volume: '',
        pages: '902',
        doi: 'ISBN: 978-0-8121-0977-5',
        category: 'Дарслик',
        summary: 'Саноат фармацияси классик дарслиги. Таблетка, капсула, эритмалар, суспензиялар ишлаб чиқариш назариялари ва амалиёти.'
    },
    {
        title: 'Remington: The Science and Practice of Pharmacy',
        authors: 'Remington J.P., Adejare A. (ed.)',
        journal: 'Academic Press (Kitob, 23-нашр)',
        year: 2020,
        volume: '',
        pages: '2388',
        doi: 'ISBN: 978-0-12-820007-0',
        category: 'Дарслик',
        summary: 'Фармацевтик илмларнинг энг тўлиқ маълумотномаси. 150 йиллик тарих. Формуляция, фармакокинетика, фармакодинамика.'
    },
    {
        title: 'Handbook of Pharmaceutical Excipients',
        authors: 'Rowe R.C., Sheskey P.J., Quinn M.E. (eds.)',
        journal: 'Pharmaceutical Press & APhA (Kitob, 9-нашр)',
        year: 2020,
        volume: '',
        pages: '1296',
        doi: 'ISBN: 978-0-85711-374-9',
        category: 'Маълумотнома',
        summary: 'Ёрдамчи моддалар маълумотномаси. 400+ модданинг физик-кимёвий хоссалари, бир-бирига мослиги ва хавфсизлик маълумотлари.'
    },
    {
        title: 'Aqueous Polymeric Coatings for Pharmaceutical Dosage Forms',
        authors: 'McGinity J.W., Felton L.A.',
        journal: 'CRC Press (Kitob, 4-нашр)',
        year: 2016,
        volume: '',
        pages: '632',
        doi: 'ISBN: 978-1-4987-3332-3',
        category: 'Монография',
        summary: 'Сувли полимер қобиқлар бўйича тўлиқ монография. HPMC, PVA, Eudragit тизимлари. Қобиқ технологиялари ва муаммолар ечими.'
    },
    {
        title: 'Optimization of a Pharmaceutical Tablet Formulation Based on a Design Space Approach',
        authors: 'Krier F., Mantanus J., Sacré P.Y. et al.',
        journal: 'International Journal of Pharmaceutics',
        year: 2015,
        volume: '486(1-2)',
        pages: '71-79',
        doi: '10.1016/j.ijpharm.2015.03.025',
        category: 'Тадқиқот',
        summary: 'QbD ва PAT инструментлари ёрдамида таблетка формуляциясини оптимизациялаш. Титратион спектроскопияси.'
    },
    {
        title: 'Artificial Neural Networks in Optimization of Pharmaceutical Formulations',
        authors: 'Ananthu M.K., Goud K.V., Kalra S.',
        journal: 'Saudi Journal of Medical and Pharmaceutical Sciences',
        year: 2021,
        volume: '7(8)',
        pages: '298-306',
        doi: '10.36348/sjmps.2021.v07i08.004',
        category: 'AI/ML',
        summary: 'ANN ларнинг фармацевтик формуляцияларга қўлланилиши. Анъанавий RSM ва DoE усулларидан устунликлари.'
    },
    {
        title: 'FormulationAI: A Web Platform for Drug Formulation Prediction',
        authors: 'Ouyang D., Smith A., Wong K.',
        journal: 'Bioinformatics',
        year: 2023,
        volume: '39(9)',
        pages: 'btad142',
        doi: '10.1093/bioinformatics/btad142',
        category: 'AI/ML',
        summary: 'FormulationAI веб-платформаси — ёмон эрийдиган дориларнинг эришлигини башорат қилиш учун ML моделлар.'
    },
    {
        title: 'Pharmaceutical Process Engineering and Scale-up',
        authors: 'Levin M. (ed.)',
        journal: 'Marcel Dekker (Kitob, 2-нашр)',
        year: 2006,
        volume: '',
        pages: '544',
        doi: 'ISBN: 978-0-8247-2678-4',
        category: 'Монография',
        summary: 'Фармацевтик жараён инжиниринги. Грануляция, аралаштириш, сиқиш ва қоплаш жараёнларини масштаблаш.'
    },
    {
        title: 'Controlled Drug Delivery: Fundamentals and Applications',
        authors: 'Robinson J.R., Lee V.H.L. (eds.)',
        journal: 'Marcel Dekker (Kitob, 2-нашр)',
        year: 1987,
        volume: '',
        pages: '716',
        doi: 'ISBN: 978-0-8247-7588-1',
        category: 'Монография',
        summary: 'Назоратланган дори чиқариш тизимлари. Матрицали таблеткалар, полимер қобиқлар ва осмотик тизимлар.'
    },
    {
        title: 'ICH Q8(R2): Pharmaceutical Development',
        authors: 'ICH Expert Working Group',
        journal: 'ICH Harmonised Tripartite Guideline',
        year: 2009,
        volume: '',
        pages: '',
        doi: 'ICH Q8(R2)',
        category: 'Йўриқнома',
        summary: 'Фармацевтик ишлаб чиқаришда Quality by Design (QbD) концепцияси. Дизайн макони, критик сифат атрибутлари (CQAs).'
    },
    {
        title: 'European Pharmacopoeia (Ph. Eur.) — Monograph on Ciprofloxacin Hydrochloride',
        authors: 'EDQM Council of Europe',
        journal: 'European Pharmacopoeia (11-нашр)',
        year: 2023,
        volume: '',
        pages: '',
        doi: 'Ph.Eur. 11.0/0888',
        category: 'Фармакопея',
        summary: 'Ципрофлоксацин гидрохлорид монографияси. Спецификациялар, синов усуллари ва сифат стандартлари. EDQM расмий ҳужжати.'
    }
];

// ==================== INITIALIZATION ====================

document.addEventListener('DOMContentLoaded', () => {
    // FINISHED_DOSAGE_DB дан FORMULATIONS_DB ни қайта қуриш (синхрон)
    syncDosageToFormulations();

    // Барча тайёр дори турларини баҳолаш
    buildAllEvaluations();
    computeExcipientUsageStats();

    // Render all sections
    renderStats();
    renderTop5();
    renderAllTable();
    renderComparisonSelects();
    renderExcipientFilters();
    renderExcipientGrid();
    renderActiveIngredientFilters();
    renderActiveIngredientGrid();
    renderDosageFormGrid();
    renderLiterature();
    initNewFormulationForm();
});

// ==================== PAGE NAVIGATION ====================

function showPage(pageId) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('page-' + pageId).classList.add('active');
    document.querySelectorAll('.nav-tabs > .nav-tab, .nav-tabs > .nav-dropdown > .nav-tab').forEach(t => {
        t.classList.remove('active');
        t.classList.remove('active-parent');
    });
    // Dropdown pages
    if (pageId === 'excipientDb' || pageId === 'activeIngredientDb') {
        const trigger = document.querySelector('.nav-dropdown-trigger');
        if (trigger) trigger.classList.add('active-parent');
    } else {
        // Find matching nav button by onclick attribute
        const btn = document.querySelector(`.nav-tab[onclick*="'${pageId}'"]`);
        if (btn && !btn.classList.contains('nav-dropdown-trigger')) {
            btn.classList.add('active');
        }
    }
}

// ==================== DROPDOWN ====================

function toggleDropdown(e) {
    e.stopPropagation();
    const menu = document.getElementById('materialsDropdown');
    menu.classList.toggle('show');
}

function closeDropdown() {
    const menu = document.getElementById('materialsDropdown');
    if (menu) menu.classList.remove('show');
}

// Close dropdown when clicking outside
document.addEventListener('click', (e) => {
    if (!e.target.closest('.nav-dropdown')) {
        closeDropdown();
    }
});

// ==================== STATS BAR ====================

// ==================== EVALUATION CACHE ====================

function buildAllEvaluations() {
    _allEvaluations = [];
    Object.values(FINISHED_DOSAGE_DB).forEach(df => {
        try {
            const evaluation = evaluateDosageForm(df);
            if (evaluation) {
                _allEvaluations.push({
                    df,
                    evaluation,
                    bioScore: evaluation.efficacyScore.total,
                    techScore: evaluation.techPrediction.totalScore,
                    bioGrade: evaluation.efficacyScore.grade,
                    techGrade: evaluation.techPrediction.grade
                });
            }
        } catch (e) { console.warn('Баҳолаш хатоси:', df.name, e); }
    });

    // Жорий режимга қараб тартиблаш
    sortEvaluations();
    console.log(`✅ ${_allEvaluations.length} та формуляция баҳоланди (${_viewMode})`);
}

function sortEvaluations() {
    if (_viewMode === 'bio') {
        _allEvaluations.sort((a, b) => b.bioScore - a.bioScore);
    } else {
        _allEvaluations.sort((a, b) => b.techScore - a.techScore);
    }
}

function switchViewMode(mode) {
    _viewMode = mode;
    // Тугмаларни янгилаш
    document.querySelectorAll('.view-mode-btn').forEach(btn => {
        btn.classList.toggle('active', btn.textContent.includes(mode === 'bio' ? 'Биофарм' : 'Технологик'));
    });
    sortEvaluations();
    renderStats();
    renderTop5();
    renderAllTable();
    renderComparisonSelects();
    updateComparison();
}

// ==================== STATS ====================

function renderStats() {
    if (_allEvaluations.length === 0) return;
    const count = _allEvaluations.length;
    const excCount = Object.keys(EXCIPIENTS_DB).length;

    if (_viewMode === 'bio') {
        const avg = _allEvaluations.reduce((s, e) => s + e.bioScore, 0) / count;
        const best = _allEvaluations[0].bioScore;
        document.getElementById('dashboardTitle').textContent = '🧬 Биофармацевтик прогноз — Топ 5';
        document.getElementById('dashboardDesc').textContent = `${count} та тайёр дори тури биофармацевтик кўрсаткичлар бўйича баҳоланди.`;
        document.getElementById('top5SectionTitle').textContent = 'Энг яхши 5 та (Биофармацевтик)';
        document.getElementById('statsBar').innerHTML = `
            <div class="stat-card"><div class="stat-value">${count}</div><div class="stat-label">Формуляциялар</div></div>
            <div class="stat-card"><div class="stat-value">${excCount}</div><div class="stat-label">Ёрдамчи моддалар</div></div>
            <div class="stat-card"><div class="stat-value">${best}</div><div class="stat-label">Энг юқори балл</div></div>
            <div class="stat-card"><div class="stat-value">${avg.toFixed(1)}</div><div class="stat-label">Ўртача балл</div></div>
        `;
    } else {
        const avg = _allEvaluations.reduce((s, e) => s + e.techScore, 0) / count;
        const best = _allEvaluations[0].techScore;
        document.getElementById('dashboardTitle').textContent = '🔧 Технологик прогноз — Топ 5';
        document.getElementById('dashboardDesc').textContent = `${count} та тайёр дори тури технологик кўрсаткичлар бўйича баҳоланди.`;
        document.getElementById('top5SectionTitle').textContent = 'Энг яхши 5 та (Технологик)';
        document.getElementById('statsBar').innerHTML = `
            <div class="stat-card"><div class="stat-value">${count}</div><div class="stat-label">Формуляциялар</div></div>
            <div class="stat-card"><div class="stat-value">${excCount}</div><div class="stat-label">Ёрдамчи моддалар</div></div>
            <div class="stat-card"><div class="stat-value">${best}</div><div class="stat-label">Энг юқори балл</div></div>
            <div class="stat-card"><div class="stat-value">${avg.toFixed(1)}</div><div class="stat-label">Ўртача балл</div></div>
        `;
    }
}

// ==================== TOP 5 ====================

function renderTop5() {
    if (_allEvaluations.length === 0) return;
    const top5 = _allEvaluations.slice(0, 5);
    const grid = document.getElementById('top5Grid');

    grid.innerHTML = top5.map((item, i) => {
        const score = _viewMode === 'bio' ? item.bioScore : item.techScore;
        const grade = _viewMode === 'bio' ? item.bioGrade : item.techGrade;
        const ev = item.evaluation;

        let criteriaHtml = '';
        if (_viewMode === 'bio') {
            const bd = ev.efficacyScore.breakdown;
            criteriaHtml = `
                <span class="highlight-tag strength">🧬 Биофарм: ${bd.biopharm}</span>
                <span class="highlight-tag strength">💧 Эриш: ${bd.dissolution}</span>
                <span class="highlight-tag strength">📈 ФК: ${bd.pk}</span>
                <span class="highlight-tag weakness">🤝 Мослик: ${bd.compatibility}</span>
            `;
        } else {
            const tech = ev.techPrediction.criteria;
            const topCrit = Object.entries(tech)
                .sort((a, b) => b[1].score - a[1].score)
                .slice(0, 3);
            criteriaHtml = topCrit.map(([k, c]) => {
                const pct = (c.score * 100).toFixed(0);
                return `<span class="highlight-tag ${c.score >= 0.7 ? 'strength' : 'weakness'}">${c.icon} ${c.name}: ${pct}%</span>`;
            }).join('');
        }

        return `
        <div class="rank-card rank-${i + 1} animate-in" onclick="showDosagePrediction('${item.df.id}')">
            <div class="rank-badge">${i + 1}</div>
            <div class="rank-info">
                <h3>${item.df.name}</h3>
                <div class="nd-number">${item.df.manufacturer || ''} | ${item.df.dose || ''} мг</div>
                <div class="rank-highlights">${criteriaHtml}</div>
            </div>
            <div class="rank-score">
                <div class="score-circle">
                    <span class="score-value">${score}</span>
                </div>
                <div class="grade-badge" style="background:${grade.color}20;color:${grade.color}">${grade.letter} — ${grade.label}</div>
            </div>
        </div>`;
    }).join('');
}

// ==================== ALL FORMULATIONS TABLE ====================

function renderAllTable() {
    if (_allEvaluations.length === 0) return;
    const thead = document.getElementById('allFormulationsThead');
    const tbody = document.getElementById('allFormulationsTbody');

    if (_viewMode === 'tech') {
        const techKeys = ['dissolution', 'disintegration', 'compressibility', 'flowability', 'coatingQuality', 'stability', 'bioavailabilityPotential', 'safety'];
        thead.innerHTML = `<tr>
            <th>#</th><th>Ном</th><th>Ишлаб чиқарувчи</th><th>Доза</th>
            ${techKeys.map(k => {
            const crit = _allEvaluations[0].evaluation.techPrediction.criteria[k];
            return `<th>${crit ? crit.icon + ' ' + crit.name : k}</th>`;
        }).join('')}
            <th>Умумий</th><th>Баҳо</th>
        </tr>`;

        tbody.innerHTML = _allEvaluations.map((item, idx) => {
            const tech = item.evaluation.techPrediction;
            const bars = techKeys.map(k => {
                const s = tech.criteria[k] ? tech.criteria[k].score : 0;
                const color = s >= 0.8 ? 'var(--accent-emerald)' : s >= 0.6 ? 'var(--accent-amber)' : 'var(--accent-rose)';
                return `<td><div class="mini-bar"><div class="mini-bar-fill" style="width:${s * 100}%;background:${color}"></div></div>${(s * 100).toFixed(0)}%</td>`;
            }).join('');

            return `
            <tr onclick="showDosagePrediction('${item.df.id}')" style="cursor:pointer">
                <td><strong>${idx + 1}</strong></td>
                <td><strong>${item.df.name}</strong></td>
                <td style="font-size:0.82rem">${item.df.manufacturer || ''}</td>
                <td>${item.df.dose || ''} мг</td>
                ${bars}
                <td><strong style="color:${item.techGrade.color}">${item.techScore}</strong></td>
                <td><span style="background:${item.techGrade.color}20;color:${item.techGrade.color};padding:3px 10px;border-radius:12px;font-size:0.75rem;font-weight:700">${item.techGrade.letter}</span></td>
            </tr>`;
        }).join('');
    } else {
        // Биофармацевтик режим
        thead.innerHTML = `<tr>
            <th>#</th><th>Ном</th><th>Ишлаб чиқарувчи</th><th>Доза</th>
            <th>🧬 Биофарм</th><th>💧 Эриш</th><th>📈 ФК</th><th>🤝 Мослик</th><th>🛡️ Қобиқ</th>
            <th>Умумий</th><th>Баҳо</th>
        </tr>`;

        tbody.innerHTML = _allEvaluations.map((item, idx) => {
            const bd = item.evaluation.efficacyScore.breakdown;
            const bdKeys = ['biopharm', 'dissolution', 'pk', 'compatibility', 'coating'];
            const maxVals = [30, 25, 25, 10, 10];
            const bars = bdKeys.map((k, ki) => {
                const v = bd[k];
                const pct = (v / maxVals[ki]) * 100;
                const color = pct >= 80 ? 'var(--accent-emerald)' : pct >= 60 ? 'var(--accent-amber)' : 'var(--accent-rose)';
                return `<td><div class="mini-bar"><div class="mini-bar-fill" style="width:${pct}%;background:${color}"></div></div>${v}</td>`;
            }).join('');

            return `
            <tr onclick="showDosagePrediction('${item.df.id}')" style="cursor:pointer">
                <td><strong>${idx + 1}</strong></td>
                <td><strong>${item.df.name}</strong></td>
                <td style="font-size:0.82rem">${item.df.manufacturer || ''}</td>
                <td>${item.df.dose || ''} мг</td>
                ${bars}
                <td><strong style="color:${item.bioGrade.color}">${item.bioScore}</strong></td>
                <td><span style="background:${item.bioGrade.color}20;color:${item.bioGrade.color};padding:3px 10px;border-radius:12px;font-size:0.75rem;font-weight:700">${item.bioGrade.letter}</span></td>
            </tr>`;
        }).join('');
    }
}

// ==================== DETAIL MODAL ====================

function showDetail(formId) {
    const result = allResults.find(r => r.formulation.id === formId);
    if (!result) return;

    const modal = document.getElementById('detailModal');
    modal.classList.add('active');

    // Header
    document.getElementById('modalHeader').innerHTML = `
        <h2>${result.formulation.name}</h2>
        <div class="meta">НД №${result.formulation.ndNumber} | ${result.formulation.manufacturer} | ${result.formulation.doses.join(', ')} мг | Умумий балл: <strong style="color:${result.grade.color}">${result.totalScore} (${result.grade.letter})</strong></div>
    `;

    // Radar Chart
    renderRadarChart('radarDetail', result, 'radarDetailChart');

    // Criteria Grid
    const criteriaKeys = Object.keys(SCORING_CRITERIA);
    document.getElementById('modalCriteria').innerHTML = criteriaKeys.map(key => {
        const crit = SCORING_CRITERIA[key];
        const score = result.scores[key];
        const pct = (score * 100).toFixed(0);
        const color = score >= 0.8 ? 'var(--accent-emerald)' : score >= 0.6 ? 'var(--accent-amber)' : 'var(--accent-rose)';
        const details = result.details[key] || [];

        return `
        <div class="criterion-card">
            <div class="criterion-header">
                <span class="criterion-name">${crit.icon} ${crit.name}</span>
                <span class="criterion-score" style="color:${color}">${pct}%</span>
            </div>
            <div class="criterion-bar"><div class="criterion-bar-fill" style="width:${pct}%;background:${color}"></div></div>
            <div class="criterion-details">${details.join('<br>')}</div>
        </div>`;
    }).join('');

    // Recommendations
    document.getElementById('modalRecommendations').innerHTML =
        result.recommendations.length > 0
            ? result.recommendations.map(r => `<li>💡 ${r}</li>`).join('')
            : '<li style="border-left-color:var(--accent-emerald)">✅ Жиддий таклифлар йўқ — формуляция яхши мувозанатланган</li>';

    // Composition Table
    const allIngredients = [
        ...result.formulation.core.map(i => ({ ...i, section: 'Ядро' })),
        ...(result.formulation.coating || []).map(i => ({ ...i, section: 'Қобиқ' }))
    ];

    document.getElementById('modalCompositionBody').innerHTML = allIngredients.map(ing => {
        const exc = EXCIPIENTS_DB[ing.excipientId];
        if (!exc) return '';
        const cats = exc.categories.map(c => EXCIPIENT_CATEGORIES[c]?.name || c).join(', ');
        const inRange = ing.amount >= exc.optimalRange.min && ing.amount <= exc.optimalRange.max;
        const rangeColor = inRange ? 'var(--accent-emerald)' : 'var(--accent-amber)';

        return `
        <tr>
            <td><strong>${exc.nameUz || exc.nameRu}</strong><br><small style="color:var(--text-muted)">${ing.section}</small></td>
            <td><span class="category-badge">${exc.categories[0]}</span></td>
            <td><strong>${ing.amount}%</strong></td>
            <td style="color:${rangeColor}">${exc.optimalRange.min}-${exc.optimalRange.max}%</td>
        </tr>`;
    }).join('');
}

function closeModal() {
    document.getElementById('detailModal').classList.remove('active');
}

// Close modal on overlay click
document.getElementById('detailModal').addEventListener('click', (e) => {
    if (e.target.classList.contains('modal-overlay')) closeModal();
});

// ==================== RADAR CHART ====================

function renderRadarChart(canvasId, result, chartVarName) {
    const ctx = document.getElementById(canvasId).getContext('2d');
    const labels = Object.keys(SCORING_CRITERIA).map(k => SCORING_CRITERIA[k].name);
    const data = Object.keys(SCORING_CRITERIA).map(k => (result.scores[k] * 100).toFixed(0));

    if (chartVarName === 'radarDetailChart' && radarDetailChart) radarDetailChart.destroy();

    const chart = new Chart(ctx, {
        type: 'radar',
        data: {
            labels,
            datasets: [{
                label: result.formulation.name,
                data,
                backgroundColor: 'rgba(6, 182, 212, 0.15)',
                borderColor: 'rgba(6, 182, 212, 0.8)',
                borderWidth: 2,
                pointBackgroundColor: 'rgba(6, 182, 212, 1)',
                pointRadius: 4
            }]
        },
        options: {
            responsive: true,
            scales: {
                r: {
                    beginAtZero: true,
                    max: 100,
                    ticks: { color: '#64748b', font: { size: 10 } },
                    grid: { color: 'rgba(148,163,184,0.1)' },
                    pointLabels: { color: '#94a3b8', font: { size: 11, weight: 500 } },
                    angleLines: { color: 'rgba(148,163,184,0.1)' }
                }
            },
            plugins: { legend: { labels: { color: '#f0f4f8' } } }
        }
    });

    if (chartVarName === 'radarDetailChart') radarDetailChart = chart;
    return chart;
}

// ==================== COMPARISON ====================

function renderComparisonSelects() {
    if (_allEvaluations.length === 0) return;
    const options = _allEvaluations.map((item, i) => {
        const score = _viewMode === 'bio' ? item.bioScore : item.techScore;
        return `<option value="${item.df.id}">${i + 1}. ${item.df.name} (${score})</option>`;
    }).join('');

    const s1 = document.getElementById('compareSelect1');
    const s2 = document.getElementById('compareSelect2');
    const prev1 = s1.value;
    const prev2 = s2.value;
    s1.innerHTML = options;
    s2.innerHTML = options;

    // Аввалги танловни сақлаш
    if (prev1 && [...s1.options].some(o => o.value === prev1)) s1.value = prev1;
    if (prev2 && [...s2.options].some(o => o.value === prev2)) s2.value = prev2;
    else if (_allEvaluations.length >= 2) s2.selectedIndex = 1;

    updateComparison();
}

function updateComparison() {
    const id1 = document.getElementById('compareSelect1').value;
    const id2 = document.getElementById('compareSelect2').value;
    const e1 = _allEvaluations.find(e => e.df.id === id1);
    const e2 = _allEvaluations.find(e => e.df.id === id2);
    if (!e1 || !e2) return;

    const ctx = document.getElementById('radarCompare').getContext('2d');
    if (radarCompareChart) radarCompareChart.destroy();

    let labels, data1, data2, rows;

    if (_viewMode === 'tech') {
        const techKeys = ['dissolution', 'disintegration', 'compressibility', 'flowability', 'coatingQuality', 'stability', 'bioavailabilityPotential', 'safety'];
        labels = techKeys.map(k => e1.evaluation.techPrediction.criteria[k]?.name || k);
        data1 = techKeys.map(k => ((e1.evaluation.techPrediction.criteria[k]?.score || 0) * 100).toFixed(0));
        data2 = techKeys.map(k => ((e2.evaluation.techPrediction.criteria[k]?.score || 0) * 100).toFixed(0));
        rows = techKeys.map(k => {
            const c1 = e1.evaluation.techPrediction.criteria[k];
            const c2 = e2.evaluation.techPrediction.criteria[k];
            const s1 = ((c1?.score || 0) * 100).toFixed(0);
            const s2 = ((c2?.score || 0) * 100).toFixed(0);
            const diff = s1 - s2;
            const diffColor = diff > 0 ? 'var(--accent-emerald)' : diff < 0 ? 'var(--accent-rose)' : 'var(--text-muted)';
            return `<tr><td>${c1?.icon || ''} ${c1?.name || k}</td><td>${s1}%</td><td>${s2}%</td><td style="color:${diffColor};font-weight:700">${diff > 0 ? '+' : ''}${diff}%</td></tr>`;
        }).join('');
    } else {
        const bioKeys = ['biopharm', 'dissolution', 'pk', 'compatibility', 'coating'];
        const bioLabels = ['🧬 Биофарм', '💧 Эриш', '📈 ФК', '🤝 Мослик', '🛡️ Қобиқ'];
        const maxVals = [30, 25, 25, 10, 10];
        labels = bioLabels.map(l => l.replace(/^.\s/, ''));
        data1 = bioKeys.map((k, i) => ((e1.evaluation.efficacyScore.breakdown[k] / maxVals[i]) * 100).toFixed(0));
        data2 = bioKeys.map((k, i) => ((e2.evaluation.efficacyScore.breakdown[k] / maxVals[i]) * 100).toFixed(0));
        rows = bioKeys.map((k, i) => {
            const s1 = e1.evaluation.efficacyScore.breakdown[k];
            const s2 = e2.evaluation.efficacyScore.breakdown[k];
            const diff = s1 - s2;
            const diffColor = diff > 0 ? 'var(--accent-emerald)' : diff < 0 ? 'var(--accent-rose)' : 'var(--text-muted)';
            return `<tr><td>${bioLabels[i]}</td><td>${s1}</td><td>${s2}</td><td style="color:${diffColor};font-weight:700">${diff > 0 ? '+' : ''}${diff}</td></tr>`;
        }).join('');
    }

    radarCompareChart = new Chart(ctx, {
        type: 'radar',
        data: {
            labels,
            datasets: [
                {
                    label: e1.df.name,
                    data: data1,
                    backgroundColor: 'rgba(6, 182, 212, 0.15)',
                    borderColor: 'rgba(6, 182, 212, 0.8)',
                    borderWidth: 2,
                    pointRadius: 4
                },
                {
                    label: e2.df.name,
                    data: data2,
                    backgroundColor: 'rgba(139, 92, 246, 0.15)',
                    borderColor: 'rgba(139, 92, 246, 0.8)',
                    borderWidth: 2,
                    pointRadius: 4
                }
            ]
        },
        options: {
            responsive: true,
            scales: {
                r: {
                    beginAtZero: true, max: 100,
                    ticks: { color: '#64748b', font: { size: 10 } },
                    grid: { color: 'rgba(148,163,184,0.1)' },
                    pointLabels: { color: '#94a3b8', font: { size: 11, weight: 500 } },
                    angleLines: { color: 'rgba(148,163,184,0.1)' }
                }
            },
            plugins: { legend: { labels: { color: '#f0f4f8' } } }
        }
    });

    // Тафсилот жадвали
    const score1 = _viewMode === 'bio' ? e1.bioScore : e1.techScore;
    const score2 = _viewMode === 'bio' ? e2.bioScore : e2.techScore;
    const grade1 = _viewMode === 'bio' ? e1.bioGrade : e1.techGrade;
    const grade2 = _viewMode === 'bio' ? e2.bioGrade : e2.techGrade;

    document.getElementById('comparisonDetails').innerHTML = `
        <table class="composition-table">
            <thead><tr><th>Мезон</th><th>${e1.df.name}</th><th>${e2.df.name}</th><th>Фарқ</th></tr></thead>
            <tbody>
                ${rows}
                <tr style="border-top:2px solid var(--border-color)">
                    <td><strong>УМУМИЙ</strong></td>
                    <td><strong style="color:${grade1.color}">${score1}</strong></td>
                    <td><strong style="color:${grade2.color}">${score2}</strong></td>
                    <td><strong>${(score1 - score2).toFixed(1)}</strong></td>
                </tr>
            </tbody>
        </table>
    `;
}

// ==================== EXCIPIENT DATABASE ====================

function renderExcipientFilters() {
    const cats = Object.entries(EXCIPIENT_CATEGORIES);
    document.getElementById('excipientFilters').innerHTML =
        `<button class="filter-btn active" onclick="filterExcipients('ALL')">Барчаси</button>` +
        cats.map(([k, v]) => `<button class="filter-btn" onclick="filterExcipients('${k}')">${v.icon} ${v.nameEn}</button>`).join('');
}

function renderExcipientGrid(filter = 'ALL') {
    const grid = document.getElementById('excipientGrid');
    const search = (document.getElementById('excipientSearch')?.value || '').toLowerCase();
    const excipients = Object.values(EXCIPIENTS_DB).filter(exc => {
        if (filter !== 'ALL' && !exc.categories.includes(filter)) return false;
        if (search && !exc.name.toLowerCase().includes(search) && !(exc.nameRu || '').toLowerCase().includes(search) && !(exc.nameUz || '').toLowerCase().includes(search)) return false;
        return true;
    });

    const totalForms = FORMULATIONS_DB.length;
    grid.innerHTML = excipients.map(exc => {
        const cats = exc.categories.map(c => `<span class="cat-tag">${EXCIPIENT_CATEGORIES[c]?.icon || ''} ${c}</span>`).join('');
        const usageCount = excipientUsageStats[exc.id] || 0;
        const usagePct = ((usageCount / totalForms) * 100).toFixed(0);
        const usageColor = usageCount >= 20 ? 'var(--accent-emerald)' : usageCount >= 10 ? 'var(--accent-cyan)' : usageCount >= 5 ? 'var(--accent-amber)' : 'var(--text-muted)';
        const nameWithUz = exc.nameUz ? `${exc.name} (${exc.nameUz})` : exc.name;

        // Literature references
        const refs = EXCIPIENT_LITERATURE_REFS[exc.id] || [];
        const refsHtml = refs.length > 0
            ? ' ' + refs.map(r => `<a href="#" onclick="event.preventDefault();scrollToLiterature(${r})" style="color:var(--accent-cyan);text-decoration:none;font-size:0.72rem;font-weight:700">[${r}]</a>`).join('')
            : '';

        return `
        <div class="excipient-card">
            <h4>${exc.nameUz || exc.nameRu}</h4>
            <div style="font-size:0.82rem;color:var(--text-secondary);margin-bottom:2px">${nameWithUz}</div>
            <div class="trade-name">${exc.tradeName || ''}</div>
            <div class="categories">${cats}</div>
            <div style="margin:6px 0;padding:4px 10px;border-radius:8px;background:${usageColor}15;border:1px solid ${usageColor}30;font-size:0.78rem;display:inline-block;cursor:pointer" onclick="showExcipientFormulations('${exc.id}')" title="Босинг — формуляциялар рўйхати">
                📊 <strong style="color:${usageColor}">${usageCount}/${totalForms}</strong> формуляцияда (${usagePct}%) ▶
            </div>
            <div class="excipient-props">
                <div class="prop"><span class="prop-label">Мол. масса</span><span class="prop-value">${exc.molecularWeight || '—'}</span></div>
                <div class="prop"><span class="prop-label">CAS</span><span class="prop-value">${exc.casNumber || '—'}</span></div>
                <div class="prop"><span class="prop-label">Прессланувчанлик</span><span class="prop-value">${exc.compressibility !== null && exc.compressibility !== undefined ? (exc.compressibility * 100).toFixed(0) + '%' : '—'}</span></div>
                <div class="prop"><span class="prop-label">Сочилувчанлик</span><span class="prop-value">${exc.flowability !== null && exc.flowability !== undefined ? (exc.flowability * 100).toFixed(0) + '%' : '—'}</span></div>
                <div class="prop"><span class="prop-label">Мослик</span><span class="prop-value" style="color:${exc.compatibilityWithCiprofloxacin >= 0.9 ? 'var(--accent-emerald)' : exc.compatibilityWithCiprofloxacin >= 0.7 ? 'var(--accent-amber)' : 'var(--accent-rose)'}">${exc.compatibilityWithCiprofloxacin ? (exc.compatibilityWithCiprofloxacin * 100).toFixed(0) + '%' : '—'}</span></div>
                <div class="prop"><span class="prop-label">Оптимал</span><span class="prop-value">${exc.optimalRange ? exc.optimalRange.min + '-' + exc.optimalRange.max + '%' : '—'}</span></div>
            </div>
            <p style="font-size:0.78rem;color:var(--text-muted);margin-top:8px;line-height:1.4">${exc.description || ''}${refsHtml}</p>
            <div class="card-actions">
                <button class="btn-edit" onclick="event.stopPropagation(); openEditSubstanceModal('${exc.id}', 'excipient')">✏️ Таҳрирлаш</button>
            </div>
        </div>`;
    }).join('');
}

function filterExcipients(category) {
    if (typeof category === 'string' && category !== 'ALL') {
        renderExcipientGrid(category);
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        event.target.classList.add('active');
    } else {
        renderExcipientGrid('ALL');
        const btns = document.querySelectorAll('.filter-btn');
        btns.forEach(b => b.classList.remove('active'));
        if (btns.length > 0) btns[0].classList.add('active');
    }
}

// ==================== LITERATURE ====================

function renderLiterature() {
    const categories = {};
    LITERATURE.forEach(lit => {
        const cat = lit.category || 'Бошқа';
        if (!categories[cat]) categories[cat] = [];
        categories[cat].push(lit);
    });

    const catIcons = {
        'AI/ML': '🤖', 'Ципрофлоксацин': '💊', 'Дарслик': '📖',
        'Монография': '📘', 'Маълумотнома': '📗', 'Йўриқнома': '📋',
        'Фармакопея': '🏛️', 'Тадқиқот': '🔬', 'Бошқа': '📄'
    };

    let counter = 0;
    document.getElementById('literatureList').innerHTML = Object.entries(categories).map(([cat, items]) => {
        const icon = catIcons[cat] || '📄';
        const articles = items.map(lit => {
            counter++;
            const refNum = counter;
            const isISBN = lit.doi.startsWith('ISBN') || lit.doi.startsWith('ICH') || lit.doi.startsWith('Ph.Eur');
            const linkHtml = isISBN
                ? `<span class="doi-link">${lit.doi}</span>`
                : `<a href="https://doi.org/${lit.doi}" target="_blank" class="doi-link" onclick="event.stopPropagation()">DOI: ${lit.doi}</a>`;

            // Count how many excipients reference this article
            let excCount = 0;
            for (const refs of Object.values(EXCIPIENT_LITERATURE_REFS)) {
                if (refs.includes(refNum)) excCount++;
            }
            const excBadge = excCount > 0
                ? `<span style="margin-left:8px;font-size:0.72rem;background:rgba(16,185,129,0.12);color:var(--accent-emerald);padding:2px 8px;border-radius:12px;cursor:pointer" onclick="event.stopPropagation();showLiteratureExcipients(${refNum})">🧪 ${excCount} модда ▶</span>`
                : '';

            return `
            <div class="lit-article" id="lit-ref-${refNum}" onclick="showLiteratureExcipients(${refNum})">
                <h4>${refNum}. ${lit.title}${excBadge}</h4>
                <div class="authors">${lit.authors}</div>
                <div class="journal">${lit.journal}, ${lit.year}${lit.volume ? '; ' + lit.volume : ''}${lit.pages ? ': ' + lit.pages + ' б.' : ''}</div>
                ${linkHtml}
                <div class="summary">${lit.summary}</div>
            </div>`;
        }).join('');
        return `<h3 style="margin:2rem 0 1rem;color:var(--accent-cyan);font-size:1.1rem">${icon} ${cat}</h3>${articles}`;
    }).join('');
}

// ==================== NEW FORMULATION ====================

function initNewFormulationForm() {
    addIngredientRow('core');
    addIngredientRow('core');
    addIngredientRow('coating');
}

function addIngredientRow(section) {
    const container = document.getElementById(section === 'core' ? 'newCoreIngredients' : 'newCoatingIngredients');
    const options = Object.entries(EXCIPIENTS_DB).map(([k, v]) =>
        `<option value="${k}">${v.nameUz || v.nameRu} (${v.name})</option>`
    ).join('');

    const div = document.createElement('div');
    div.className = 'ingredient-row';
    div.innerHTML = `
        <select class="comparison-select" data-section="${section}">${options}</select>
        <input type="number" class="search-input" placeholder="%" min="0" max="100" step="0.1" data-section="${section}" style="padding:8px">
        <button class="btn btn-danger btn-sm" onclick="this.parentElement.remove()">✕</button>
    `;
    container.appendChild(div);
}

function evaluateNewFormulation() {
    const name = document.getElementById('newName').value || 'Янги формуляция';
    const coreRows = document.querySelectorAll('#newCoreIngredients .ingredient-row');
    const coatingRows = document.querySelectorAll('#newCoatingIngredients .ingredient-row');

    const core = [];
    coreRows.forEach(row => {
        const select = row.querySelector('select');
        const input = row.querySelector('input');
        if (select.value && input.value) {
            core.push({ excipientId: select.value, amount: parseFloat(input.value), unit: '%' });
        }
    });

    const coating = [];
    coatingRows.forEach(row => {
        const select = row.querySelector('select');
        const input = row.querySelector('input');
        if (select.value && input.value) {
            coating.push({ excipientId: select.value, amount: parseFloat(input.value), unit: '%' });
        }
    });

    if (core.length === 0) {
        document.getElementById('newFormulationResult').innerHTML = '<p style="color:var(--accent-rose)">⚠️ Камида бир ядро моддасини киритинг!</p>';
        return;
    }

    const newForm = { id: 999, name, ndNumber: 'ЯНГИ', manufacturer: 'Фойдаланувчи', doses: [500], type: 'film-coated', core, coating };
    const result = evaluateFormulation(newForm, EXCIPIENTS_DB);

    document.getElementById('newFormulationResult').innerHTML = `
        <div class="rank-card" style="cursor:default">
            <div class="rank-badge" style="background:var(--gradient-primary);color:white">★</div>
            <div class="rank-info">
                <h3>${name}</h3>
                <div class="nd-number">Янги формуляция | Ядро: ${core.length} модда | Қобиқ: ${coating.length} модда</div>
                <div class="rank-highlights">
                    ${result.strengths.slice(0, 2).map(s => `<span class="highlight-tag strength">✅ ${s.label}</span>`).join('')}
                    ${result.weaknesses.slice(0, 2).map(w => `<span class="highlight-tag weakness">⚠️ ${w.label}</span>`).join('')}
                </div>
            </div>
            <div class="rank-score">
                <div class="score-circle">
                    <span class="score-value">${result.totalScore}</span>
                </div>
                <div class="grade-badge" style="background:${result.grade.color}20;color:${result.grade.color}">${result.grade.letter} — ${result.grade.label}</div>
            </div>
        </div>
        ${result.recommendations.length > 0 ? `
        <h4 style="margin:1rem 0 0.5rem">💡 Тавсиялар:</h4>
        <ul class="recommendations-list">${result.recommendations.map(r => `<li>${r}</li>`).join('')}</ul>
        ` : '<p style="color:var(--accent-emerald);margin-top:1rem">✅ Жиддий тавсиялар йўқ</p>'}
    `;
}

// ==================== ACTIVE INGREDIENT DATABASE ====================

function renderActiveIngredientFilters() {
    const cats = Object.entries(ACTIVE_INGREDIENT_CATEGORIES);
    document.getElementById('activeIngredientFilters').innerHTML =
        `<button class="filter-btn active" onclick="filterActiveIngredients('ALL')">Барчаси</button>` +
        cats.map(([k, v]) => `<button class="filter-btn" onclick="filterActiveIngredients('${k}')">${v.icon} ${v.nameEn}</button>`).join('');
}

function renderActiveIngredientGrid(filter = 'ALL') {
    const grid = document.getElementById('activeIngredientGrid');
    const search = (document.getElementById('activeIngredientSearch')?.value || '').toLowerCase();
    const ingredients = Object.values(ACTIVE_INGREDIENTS_DB).filter(ai => {
        if (filter !== 'ALL' && !ai.categories.includes(filter)) return false;
        if (search && !ai.name.toLowerCase().includes(search) && !(ai.nameRu || '').toLowerCase().includes(search) && !(ai.nameUz || '').toLowerCase().includes(search)) return false;
        return true;
    });

    grid.innerHTML = ingredients.map(ai => {
        const cats = ai.categories.map(c => `<span class="cat-tag">${ACTIVE_INGREDIENT_CATEGORIES[c]?.icon || ''} ${ACTIVE_INGREDIENT_CATEGORIES[c]?.nameEn || c}</span>`).join('');
        const dosesHtml = ai.doses ? ai.doses.join(', ') + ' мг' : '—';

        return `
        <div class="active-ingredient-card">
            <h4>${ai.nameUz || ai.nameRu || ai.name}</h4>
            <div style="font-size:0.82rem;color:var(--text-secondary);margin-bottom:2px">${ai.name}${ai.nameRu ? ' (' + ai.nameRu + ')' : ''}</div>
            ${ai.bcsClass ? `<div class="bcs-badge">BCS ${ai.bcsClass}</div>` : ''}
            <div class="categories">${cats}</div>
            ${ai.therapeuticCategory ? `<div style="font-size:0.78rem;color:var(--accent-cyan);font-style:italic;margin-bottom:8px">${ai.therapeuticCategory}</div>` : ''}
            <div class="excipient-props">
                <div class="prop"><span class="prop-label">Мол. масса</span><span class="prop-value">${ai.molecularWeight || '—'}</span></div>
                <div class="prop"><span class="prop-label">CAS</span><span class="prop-value">${ai.casNumber || '—'}</span></div>
                <div class="prop"><span class="prop-label">pKa</span><span class="prop-value">${ai.pKa ? ai.pKa.join(', ') : '—'}</span></div>
                <div class="prop"><span class="prop-label">logP</span><span class="prop-value">${ai.logP != null ? ai.logP : '—'}</span></div>
                <div class="prop"><span class="prop-label">Биомавжудлик</span><span class="prop-value" style="color:${ai.bioavailability >= 70 ? 'var(--accent-emerald)' : ai.bioavailability >= 40 ? 'var(--accent-amber)' : 'var(--accent-rose)'}">${ai.bioavailabilityRange || (ai.bioavailability + '%')}</span></div>
                <div class="prop"><span class="prop-label">Дозалар</span><span class="prop-value">${dosesHtml}</span></div>
                <div class="prop"><span class="prop-label">Ярим чиқиш</span><span class="prop-value">${ai.halfLife || '—'}</span></div>
                <div class="prop"><span class="prop-label">Шимилиш</span><span class="prop-value">${ai.absorptionSite || '—'}</span></div>
            </div>
            ${ai.mechanismOfAction ? `<div style="font-size:0.75rem;color:var(--text-muted);margin-top:6px"><strong>Таъсир механизми:</strong> ${ai.mechanismOfAction}</div>` : ''}
            <p style="font-size:0.78rem;color:var(--text-muted);margin-top:8px;line-height:1.4">${ai.description || ''}</p>
            <div class="card-actions">
                <button class="btn-edit" onclick="event.stopPropagation(); openEditSubstanceModal('${ai.id}', 'active')">✏️ Таҳрирлаш</button>
            </div>
        </div>`;
    }).join('');
}

function filterActiveIngredients(category) {
    if (typeof category === 'string' && category !== 'ALL') {
        renderActiveIngredientGrid(category);
        document.querySelectorAll('#activeIngredientFilters .filter-btn').forEach(b => b.classList.remove('active'));
        event.target.classList.add('active');
    } else {
        renderActiveIngredientGrid('ALL');
        const btns = document.querySelectorAll('#activeIngredientFilters .filter-btn');
        btns.forEach(b => b.classList.remove('active'));
        if (btns.length > 0) btns[0].classList.add('active');
    }
}

// ==================== SUBSTANCE ADD/EDIT MODAL ====================

function openAddSubstanceModal(type) {
    document.getElementById('substanceForm').reset();
    document.getElementById('sf_editId').value = '';
    document.getElementById('sf_type').value = type;
    document.getElementById('substanceModalTitle').textContent = type === 'active' ? '➕ Янги фаол модда қўшиш' : '➕ Янги ёрдамчи модда қўшиш';

    // Show/hide sections based on type
    document.getElementById('sf_techSection').style.display = type === 'excipient' ? '' : 'none';
    document.getElementById('sf_bioSection').style.display = type === 'active' ? '' : 'none';

    // Populate category dropdown
    populateCategoryDropdown(type);

    document.getElementById('substanceModal').classList.add('active');
}

function openEditSubstanceModal(id, type) {
    document.getElementById('substanceForm').reset();
    document.getElementById('sf_editId').value = id;
    document.getElementById('sf_type').value = type;
    document.getElementById('substanceModalTitle').textContent = type === 'active' ? '✏️ Фаол модда таҳрирлаш' : '✏️ Ёрдамчи модда таҳрирлаш';

    // Show/hide sections
    document.getElementById('sf_techSection').style.display = type === 'excipient' ? '' : 'none';
    document.getElementById('sf_bioSection').style.display = type === 'active' ? '' : 'none';

    // Populate category dropdown
    populateCategoryDropdown(type);

    // Fill form with existing data
    const data = type === 'active' ? ACTIVE_INGREDIENTS_DB[id] : EXCIPIENTS_DB[id];
    if (!data) return;

    document.getElementById('sf_name').value = data.name || '';
    document.getElementById('sf_nameRu').value = data.nameRu || '';
    document.getElementById('sf_nameUz').value = data.nameUz || '';
    document.getElementById('sf_tradeName').value = data.tradeName || '';
    document.getElementById('sf_casNumber').value = data.casNumber || '';
    document.getElementById('sf_category').value = data.categories?.[0] || '';
    document.getElementById('sf_molecularWeight').value = data.molecularWeight || '';
    document.getElementById('sf_empiricalFormula').value = data.empiricalFormula || '';
    document.getElementById('sf_hygroscopicity').value = data.hygroscopicity || 'Ўрта';
    document.getElementById('sf_description').value = data.description || '';

    // Solubility
    if (data.solubility) {
        document.getElementById('sf_solubilityWater').value = typeof data.solubility === 'string' ? data.solubility : (data.solubility.water || '');
        document.getElementById('sf_solubilityEthanol').value = typeof data.solubility === 'string' ? '' : (data.solubility.ethanol || '');
    }

    // Melting point
    if (data.meltingPoint) {
        document.getElementById('sf_meltingPointMin').value = data.meltingPoint.min || '';
        document.getElementById('sf_meltingPointMax').value = data.meltingPoint.max || '';
    }

    // pH
    if (data.pH) {
        document.getElementById('sf_pHTypical').value = data.pH.typical || '';
    }

    // Safety
    if (data.safetyProfile) {
        document.getElementById('sf_gras').checked = data.safetyProfile.gras !== false;
        document.getElementById('sf_fdaApproved').checked = data.safetyProfile.fdaApproved !== false;
    }

    // Stability
    if (data.stability) {
        document.getElementById('sf_stabilityLight').value = data.stability.light || '';
        document.getElementById('sf_stabilityHeat').value = data.stability.heat || '';
    }

    // Excipient-specific fields
    if (type === 'excipient') {
        document.getElementById('sf_compressibility').value = data.compressibility != null ? data.compressibility : '';
        document.getElementById('sf_flowability').value = data.flowability != null ? data.flowability : '';
        document.getElementById('sf_carrIndex').value = data.carrIndex != null ? data.carrIndex : '';
        document.getElementById('sf_hausnerRatio').value = data.hausnerRatio != null ? data.hausnerRatio : '';
        document.getElementById('sf_compatibility').value = data.compatibilityWithCiprofloxacin != null ? data.compatibilityWithCiprofloxacin : '';
        document.getElementById('sf_stabilityContribution').value = data.stabilityContribution != null ? data.stabilityContribution : '';
        document.getElementById('sf_dissolutionEffect').value = data.dissolutionEffect != null ? data.dissolutionEffect : '';
        document.getElementById('sf_disintegrationEffect').value = data.disintegrationEffect != null ? data.disintegrationEffect : '';
        if (data.optimalRange) {
            document.getElementById('sf_optimalMin').value = data.optimalRange.min || '';
            document.getElementById('sf_optimalMax').value = data.optimalRange.max || '';
        }
    }

    // Active ingredient-specific fields
    if (type === 'active') {
        document.getElementById('sf_bcsClass').value = data.bcsClass || 'IV';
        document.getElementById('sf_pKa').value = data.pKa ? data.pKa.join(', ') : '';
        document.getElementById('sf_logP').value = data.logP != null ? data.logP : '';
        document.getElementById('sf_bioavailability').value = data.bioavailability != null ? data.bioavailability : '';
        document.getElementById('sf_halfLife').value = data.halfLife || '';
        document.getElementById('sf_absorptionSite').value = data.absorptionSite || '';
        document.getElementById('sf_therapeuticCategory').value = data.therapeuticCategory || '';
        document.getElementById('sf_mechanismOfAction').value = data.mechanismOfAction || '';
        document.getElementById('sf_doses').value = data.doses ? data.doses.join(', ') : '';
    }

    document.getElementById('substanceModal').classList.add('active');
}

function closeSubstanceModal() {
    document.getElementById('substanceModal').classList.remove('active');
}

document.getElementById('substanceModal').addEventListener('click', (e) => {
    if (e.target.classList.contains('modal-overlay')) closeSubstanceModal();
});

function populateCategoryDropdown(type) {
    const cats = type === 'active' ? ACTIVE_INGREDIENT_CATEGORIES : EXCIPIENT_CATEGORIES;
    const select = document.getElementById('sf_category');
    select.innerHTML = Object.entries(cats).map(([k, v]) => `<option value="${k}">${v.icon} ${v.name}</option>`).join('');
}

function saveSubstance() {
    const type = document.getElementById('sf_type').value;
    const editId = document.getElementById('sf_editId').value;
    const name = document.getElementById('sf_name').value.trim();
    if (!name) return alert('Модда номини киритинг!');

    // Generate ID from name if new
    const id = editId || name.toUpperCase().replace(/[^A-Z0-9]/g, '_').replace(/_+/g, '_');

    // Common fields
    const substance = {
        id,
        name,
        nameRu: document.getElementById('sf_nameRu').value.trim(),
        nameUz: document.getElementById('sf_nameUz').value.trim(),
        tradeName: document.getElementById('sf_tradeName').value.trim(),
        casNumber: document.getElementById('sf_casNumber').value.trim(),
        categories: [document.getElementById('sf_category').value],
        molecularWeight: parseFloat(document.getElementById('sf_molecularWeight').value) || null,
        empiricalFormula: document.getElementById('sf_empiricalFormula').value.trim(),
        solubility: {
            water: document.getElementById('sf_solubilityWater').value.trim(),
            ethanol: document.getElementById('sf_solubilityEthanol').value.trim()
        },
        meltingPoint: {
            min: parseFloat(document.getElementById('sf_meltingPointMin').value) || null,
            max: parseFloat(document.getElementById('sf_meltingPointMax').value) || null,
            unit: '°C'
        },
        hygroscopicity: document.getElementById('sf_hygroscopicity').value,
        pH: { typical: parseFloat(document.getElementById('sf_pHTypical').value) || null },
        stability: {
            light: document.getElementById('sf_stabilityLight').value.trim(),
            heat: document.getElementById('sf_stabilityHeat').value.trim()
        },
        safetyProfile: {
            gras: document.getElementById('sf_gras').checked,
            fdaApproved: document.getElementById('sf_fdaApproved').checked,
            ldCategory: 'Паст токсик'
        },
        description: document.getElementById('sf_description').value.trim()
    };

    if (type === 'excipient') {
        // Excipient-specific
        substance.compressibility = parseFloat(document.getElementById('sf_compressibility').value) || null;
        substance.flowability = parseFloat(document.getElementById('sf_flowability').value) || null;
        substance.carrIndex = parseFloat(document.getElementById('sf_carrIndex').value) || null;
        substance.hausnerRatio = parseFloat(document.getElementById('sf_hausnerRatio').value) || null;
        substance.compatibilityWithCiprofloxacin = parseFloat(document.getElementById('sf_compatibility').value) || 0.80;
        substance.stabilityContribution = parseFloat(document.getElementById('sf_stabilityContribution').value) || 0.80;
        substance.dissolutionEffect = parseFloat(document.getElementById('sf_dissolutionEffect').value) || 0.50;
        substance.disintegrationEffect = parseFloat(document.getElementById('sf_disintegrationEffect').value) || 0.50;
        substance.optimalRange = {
            min: parseFloat(document.getElementById('sf_optimalMin').value) || 0,
            max: parseFloat(document.getElementById('sf_optimalMax').value) || 100,
            unit: '%'
        };

        // Merge with existing data if editing
        if (editId && EXCIPIENTS_DB[editId]) {
            Object.assign(EXCIPIENTS_DB[editId], substance);
        } else {
            EXCIPIENTS_DB[id] = substance;
        }
        saveExcipientToStorage(editId || id, substance);

        // Re-render
        renderExcipientGrid();
    } else {
        // Active ingredient-specific
        substance.bcsClass = document.getElementById('sf_bcsClass').value;
        substance.pKa = document.getElementById('sf_pKa').value.split(',').map(v => parseFloat(v.trim())).filter(v => !isNaN(v));
        substance.logP = parseFloat(document.getElementById('sf_logP').value);
        substance.bioavailability = parseFloat(document.getElementById('sf_bioavailability').value) || 0;
        substance.bioavailabilityRange = substance.bioavailability + '%';
        substance.halfLife = document.getElementById('sf_halfLife').value.trim();
        substance.absorptionSite = document.getElementById('sf_absorptionSite').value.trim();
        substance.therapeuticCategory = document.getElementById('sf_therapeuticCategory').value.trim();
        substance.mechanismOfAction = document.getElementById('sf_mechanismOfAction').value.trim();
        substance.doses = document.getElementById('sf_doses').value.split(',').map(v => parseFloat(v.trim())).filter(v => !isNaN(v));

        // Merge with existing data if editing
        if (editId && ACTIVE_INGREDIENTS_DB[editId]) {
            Object.assign(ACTIVE_INGREDIENTS_DB[editId], substance);
        } else {
            ACTIVE_INGREDIENTS_DB[id] = substance;
        }
        saveActiveIngredientToStorage(editId || id, substance);

        // Re-render
        renderActiveIngredientGrid();
    }

    // Барча саҳифаларни янгилаш (фаол/ёрдамчи модда ўзгарганда)
    refreshAllPages();
    renderDosageFormGrid();

    closeSubstanceModal();
}

// ==================== ТАЙЁР ДОРИ ТУРИ ====================

// Temporary state for modal
let _dfExcipients = [];
let _dfCoatingMaterials = [];
let _pkChartInstance = null;
let _techRadarChartInstance = null;

/**
 * FINISHED_DOSAGE_DB ўзгарганда FORMULATIONS_DB ни қайта қуриш
 * Барча таркиблар, Дашборд, Солиштириш саҳифалари учун
 */
function syncDosageToFormulations() {
    // FORMULATIONS_DB ни FINISHED_DOSAGE_DB дан қайта қуриш
    FORMULATIONS_DB.length = 0; // мавжуд массивни тозалаш

    Object.values(FINISHED_DOSAGE_DB).forEach((df, idx) => {
        const typeMap = {
            'FILM_COATED_TABLET': 'film-coated',
            'PLAIN_TABLET': 'plain',
            'EXTENDED_RELEASE_TABLET': 'extended-release',
            'ENTERIC_COATED_TABLET': 'enteric-coated'
        };

        FORMULATIONS_DB.push({
            id: idx + 1,
            name: df.name,
            ndNumber: df.ndNumber || '',
            manufacturer: df.manufacturer || '',
            doses: [df.dose],
            type: typeMap[df.dosageFormId] || 'film-coated',
            activeIngredientId: df.activeIngredientId || 'CIPROFLOXACIN_HCL',
            source: df.source || '',
            core: (df.excipients || []).map(e => ({
                excipientId: e.id,
                amount: e.amount,
                unit: '%'
            })),
            coating: (df.coatingMaterials || []).map(e => ({
                excipientId: e.id,
                amount: e.amount,
                unit: '%'
            }))
        });
    });
}

/**
 * Барча саҳифаларни қайта рендер қилиш (Дашборд, Барча таркиблар, Солиштириш)
 */
function refreshAllPages() {
    syncDosageToFormulations();
    buildAllEvaluations();
    computeExcipientUsageStats();
    renderStats();
    renderTop5();
    renderAllTable();
    renderComparisonSelects();
    renderExcipientGrid();
    console.log('✅ Барча саҳифалар янгиланди (' + _allEvaluations.length + ' та формуляция)');
}

function renderDosageFormGrid() {
    const grid = document.getElementById('dosageFormGrid');
    const emptyMsg = document.getElementById('dosageFormEmpty');
    const countEl = document.getElementById('dosageFormCount');
    const items = Object.values(FINISHED_DOSAGE_DB);

    // Жами миқдорни кўрсатиш
    if (countEl) countEl.textContent = items.length > 0 ? `(${items.length} та)` : '';

    if (items.length === 0) {
        grid.innerHTML = '';
        emptyMsg.style.display = '';
        return;
    }
    emptyMsg.style.display = 'none';

    grid.innerHTML = items.map((df, idx) => {
        const form = DOSAGE_FORMS[df.dosageFormId] || {};
        const ai = ACTIVE_INGREDIENTS_DB[df.activeIngredientId] || {};
        const excCount = (df.excipients || []).length;
        const coatCount = (df.coatingMaterials || []).length;
        const num = idx + 1;

        // Quick evaluation
        let scoreHtml = '';
        let gradeColor = 'var(--text-muted)';
        try {
            const evaluation = evaluateDosageForm(df);
            if (evaluation) {
                gradeColor = evaluation.efficacyScore.grade.color;
                scoreHtml = `<div class="df-score-circle" style="background:${gradeColor}15;color:${gradeColor};border:2px solid ${gradeColor}40">${evaluation.efficacyScore.total}</div>`;
            }
        } catch (e) { }

        return `
        <div class="dosage-form-card" onclick="showDosagePrediction('${df.id}')">
            <div class="df-num-badge">${num}</div>
            ${scoreHtml}
            <h4>${df.name}</h4>
            <div style="font-size:0.82rem;color:var(--text-secondary)">${df.manufacturer || ''}</div>
            <div class="df-form-badge">${form.icon || '💊'} ${form.name || df.dosageFormId}</div>
            <div class="excipient-props" style="margin-top:8px">
                <div class="prop"><span class="prop-label">Фаол модда</span><span class="prop-value">${ai.nameUz || ai.name || '—'}</span></div>
                <div class="prop"><span class="prop-label">Доза</span><span class="prop-value">${df.dose || '—'} мг</span></div>
                <div class="prop"><span class="prop-label">Ёрдамчи</span><span class="prop-value">${excCount} модда</span></div>
                <div class="prop"><span class="prop-label">Қобиқ</span><span class="prop-value">${coatCount > 0 ? coatCount + ' модда' : '—'}</span></div>
            </div>
            <div class="card-actions" style="margin-top:10px">
                <button class="btn-edit" onclick="event.stopPropagation(); openEditDosageForm('${df.id}')">✏️ Таҳрирлаш</button>
                <button class="btn-edit" style="color:var(--accent-rose)" onclick="event.stopPropagation(); deleteDosageForm('${df.id}')">🗑️ Ўчириш</button>
            </div>
        </div>`;
    }).join('');
}

function populateDosageFormSelect() {
    const select = document.getElementById('df_dosageForm');
    const categories = {};
    Object.values(DOSAGE_FORMS).forEach(df => {
        if (!categories[df.category]) categories[df.category] = [];
        categories[df.category].push(df);
    });
    select.innerHTML = '<option value="">— Танланг —</option>';
    Object.entries(categories).forEach(([catKey, forms]) => {
        const cat = DOSAGE_FORM_CATEGORIES[catKey];
        const group = document.createElement('optgroup');
        group.label = `${cat.icon} ${cat.name}`;
        forms.forEach(f => {
            const opt = document.createElement('option');
            opt.value = f.id;
            opt.textContent = `${f.icon} ${f.name}`;
            group.appendChild(opt);
        });
        select.appendChild(group);
    });
}

function populateActiveIngredientSelect() {
    const select = document.getElementById('df_activeIngredient');
    select.innerHTML = '<option value="">— Фаол моддалар базасидан танланг —</option>';
    Object.values(ACTIVE_INGREDIENTS_DB).forEach(ai => {
        const opt = document.createElement('option');
        opt.value = ai.id;
        opt.textContent = `${ai.nameUz || ai.name} (${ai.name})`;
        select.appendChild(opt);
    });
    select.onchange = function () {
        const info = document.getElementById('df_activeIngredientInfo');
        const ai = ACTIVE_INGREDIENTS_DB[this.value];
        if (ai) {
            info.style.display = '';
            info.innerHTML = `<strong>${ai.nameUz || ai.name}</strong> — BCS ${ai.bcsClass || '?'}, Мол. масса: ${ai.molecularWeight || '—'}, Биомавжудлик: ${ai.bioavailability || '—'}%, T½: ${ai.halfLife || '—'}`;
        } else {
            info.style.display = 'none';
        }
    };
}

function populateExcipientSelects() {
    // Core excipients
    const excSelect = document.getElementById('df_excipientSelect');
    excSelect.innerHTML = '<option value="">— Ёрдамчи моддалар базасидан танланг —</option>';
    Object.values(EXCIPIENTS_DB).forEach(exc => {
        const opt = document.createElement('option');
        opt.value = exc.id;
        opt.textContent = `${exc.nameUz || exc.name} (${exc.name})`;
        excSelect.appendChild(opt);
    });

    // Coating materials
    const coatSelect = document.getElementById('df_coatingSelect');
    coatSelect.innerHTML = '<option value="">— Қобиқловчи моддани танланг —</option>';
    Object.values(EXCIPIENTS_DB).forEach(exc => {
        if (exc.categories && (exc.categories.includes('COATING') || exc.categories.includes('PLASTICIZER') || exc.categories.includes('OPACIFIER') || exc.categories.includes('COLORANT'))) {
            const opt = document.createElement('option');
            opt.value = exc.id;
            opt.textContent = `${exc.nameUz || exc.name}`;
            coatSelect.appendChild(opt);
        }
    });
    // Also add all excipients as fallback options
    Object.values(EXCIPIENTS_DB).forEach(exc => {
        if (!exc.categories || (!exc.categories.includes('COATING') && !exc.categories.includes('PLASTICIZER') && !exc.categories.includes('OPACIFIER') && !exc.categories.includes('COLORANT'))) {
            const opt = document.createElement('option');
            opt.value = exc.id;
            opt.textContent = `${exc.nameUz || exc.name}`;
            coatSelect.appendChild(opt);
        }
    });
}

function onDosageFormChange() {
    const formId = document.getElementById('df_dosageForm').value;
    const form = DOSAGE_FORMS[formId];
    const coatingSection = document.getElementById('df_coatingSection');
    if (form && form.requiresCoating) {
        coatingSection.style.display = '';
    } else {
        coatingSection.style.display = 'none';
    }
}

function addExcipientToDosage() {
    const select = document.getElementById('df_excipientSelect');
    const amountInput = document.getElementById('df_excipientAmount');
    const id = select.value;
    const amount = parseFloat(amountInput.value);
    if (!id) return alert('Ёрдамчи модда танланг!');
    if (!amount || amount <= 0) return alert('Миқдорни киритинг (%)!');
    if (_dfExcipients.find(e => e.id === id)) return alert('Бу модда аллақачон қўшилган!');

    const exc = EXCIPIENTS_DB[id];
    _dfExcipients.push({ id, amount, name: exc?.nameUz || exc?.name || id });
    renderExcipientChips();
    select.value = '';
    amountInput.value = '';
}

function addCoatingMaterialToDosage() {
    const select = document.getElementById('df_coatingSelect');
    const amountInput = document.getElementById('df_coatingAmount');
    const id = select.value;
    const amount = parseFloat(amountInput.value);
    if (!id) return alert('Қобиқ модда танланг!');
    if (!amount || amount <= 0) return alert('Миқдорни киритинг (%)!');
    if (_dfCoatingMaterials.find(e => e.id === id)) return alert('Бу модда аллақачон қўшилган!');

    const exc = EXCIPIENTS_DB[id];
    _dfCoatingMaterials.push({ id, amount, name: exc?.nameUz || exc?.name || id });
    renderCoatingChips();
    select.value = '';
    amountInput.value = '';
}

function renderExcipientChips() {
    const container = document.getElementById('df_excipientChips');
    container.innerHTML = _dfExcipients.map((e, i) => `
        <span class="ingredient-chip">
            ${e.name} <span class="chip-amount">${e.amount}%</span>
            <button type="button" class="chip-remove" onclick="_dfExcipients.splice(${i},1); renderExcipientChips()">✕</button>
        </span>
    `).join('');
}

function renderCoatingChips() {
    const container = document.getElementById('df_coatingChips');
    container.innerHTML = _dfCoatingMaterials.map((e, i) => `
        <span class="ingredient-chip coating-chip">
            🛡️ ${e.name} <span class="chip-amount">${e.amount}%</span>
            <button type="button" class="chip-remove" onclick="_dfCoatingMaterials.splice(${i},1); renderCoatingChips()">✕</button>
        </span>
    `).join('');
}

function openDosageFormModal() {
    document.getElementById('dosageFormForm').reset();
    document.getElementById('df_editId').value = '';
    document.getElementById('dosageFormModalTitle').textContent = '💊 Янги тайёр дори тури';
    document.getElementById('df_activeIngredientInfo').style.display = 'none';
    document.getElementById('df_coatingSection').style.display = 'none';
    _dfExcipients = [];
    _dfCoatingMaterials = [];
    renderExcipientChips();
    renderCoatingChips();

    populateDosageFormSelect();
    populateActiveIngredientSelect();
    populateExcipientSelects();

    document.getElementById('dosageFormModal').classList.add('active');
}

function openEditDosageForm(id) {
    const df = FINISHED_DOSAGE_DB[id];
    if (!df) return;

    openDosageFormModal();
    document.getElementById('df_editId').value = id;
    document.getElementById('dosageFormModalTitle').textContent = '✏️ Тайёр дори тури таҳрирлаш';
    document.getElementById('df_name').value = df.name || '';
    document.getElementById('df_dosageForm').value = df.dosageFormId || '';
    document.getElementById('df_dose').value = df.dose || '';
    document.getElementById('df_manufacturer').value = df.manufacturer || '';
    document.getElementById('df_activeIngredient').value = df.activeIngredientId || '';

    // Trigger change events
    onDosageFormChange();
    document.getElementById('df_activeIngredient').dispatchEvent(new Event('change'));

    // Restore excipients and coating
    _dfExcipients = (df.excipients || []).map(e => {
        const exc = EXCIPIENTS_DB[e.id];
        return { ...e, name: exc?.nameUz || exc?.name || e.id };
    });
    _dfCoatingMaterials = (df.coatingMaterials || []).map(e => {
        const exc = EXCIPIENTS_DB[e.id];
        return { ...e, name: exc?.nameUz || exc?.name || e.id };
    });
    renderExcipientChips();
    renderCoatingChips();
}

function closeDosageFormModal() {
    document.getElementById('dosageFormModal').classList.remove('active');
}

document.getElementById('dosageFormModal')?.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal-overlay')) closeDosageFormModal();
});

function saveDosageForm() {
    const editId = document.getElementById('df_editId').value;
    const name = document.getElementById('df_name').value.trim();
    const dosageFormId = document.getElementById('df_dosageForm').value;
    const activeIngredientId = document.getElementById('df_activeIngredient').value;
    const dose = parseFloat(document.getElementById('df_dose').value) || 500;
    const manufacturer = document.getElementById('df_manufacturer').value.trim();

    if (!name) return alert('Дори номини киритинг!');
    if (!dosageFormId) return alert('Дори шаклини танланг!');
    if (!activeIngredientId) return alert('Фаол модда танланг!');

    const id = editId || 'DF_' + Date.now();
    const dosageForm = {
        id,
        name,
        dosageFormId,
        activeIngredientId,
        dose,
        manufacturer,
        excipients: _dfExcipients.map(e => ({ id: e.id, amount: e.amount })),
        coatingMaterials: _dfCoatingMaterials.map(e => ({ id: e.id, amount: e.amount })),
        createdAt: editId ? (FINISHED_DOSAGE_DB[editId]?.createdAt || new Date().toISOString()) : new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };

    FINISHED_DOSAGE_DB[id] = dosageForm;
    saveFinishedDosageToStorage();
    renderDosageFormGrid();
    refreshAllPages();
    closeDosageFormModal();
}

function deleteDosageForm(id) {
    if (!confirm('Бу тайёр дори турини ўчиришни хоҳлайсизми?')) return;
    delete FINISHED_DOSAGE_DB[id];
    saveFinishedDosageToStorage();
    renderDosageFormGrid();
    refreshAllPages();
}

// ==================== ПРОГНОЗ МОДАЛИ ====================

function showDosagePrediction(id) {
    const df = FINISHED_DOSAGE_DB[id];
    if (!df) return;

    const evaluation = evaluateDosageForm(df);
    if (!evaluation) return alert('Баҳолаш амалга ошмади. Маълумотлар тўлиқ эмас.');

    const modal = document.getElementById('dosagePredictionModal');
    document.getElementById('predictionModalTitle').textContent = `📊 ${df.name} — Биофармацевтик прогноз`;

    // === Summary ===
    const es = evaluation.efficacyScore;
    document.getElementById('pred_summary').innerHTML = `
        <div class="pred-score-big">
            <div class="score-number" style="color:${es.grade.color}">${es.total}</div>
            <div class="score-grade" style="background:${es.grade.color}15;color:${es.grade.color};border:1px solid ${es.grade.color}30">${es.grade.letter} — ${es.grade.label}</div>
        </div>
        <div class="breakdown-bars">
            <div class="breakdown-bar">
                <div class="bar-label">🧬 Биофармацевтик (${es.breakdown.biopharm})</div>
                <div class="bar-fill-bg"><div class="bar-fill" style="width:${es.breakdown.biopharm * 100 / 30}%;background:#10b981"></div></div>
            </div>
            <div class="breakdown-bar">
                <div class="bar-label">💧 Эриш (${es.breakdown.dissolution})</div>
                <div class="bar-fill-bg"><div class="bar-fill" style="width:${es.breakdown.dissolution * 100 / 25}%;background:#06b6d4"></div></div>
            </div>
            <div class="breakdown-bar">
                <div class="bar-label">📈 Фармакокинетик (${es.breakdown.pk})</div>
                <div class="bar-fill-bg"><div class="bar-fill" style="width:${es.breakdown.pk * 100 / 25}%;background:#8b5cf6"></div></div>
            </div>
            <div class="breakdown-bar">
                <div class="bar-label">🤝 Мослик (${es.breakdown.compatibility})</div>
                <div class="bar-fill-bg"><div class="bar-fill" style="width:${es.breakdown.compatibility * 100 / 10}%;background:#f59e0b"></div></div>
            </div>
        </div>
    `;

    // === PK Params ===
    const pk = evaluation.pkParams;
    document.getElementById('pred_pkParams').innerHTML = `
        <div class="pk-param-card">
            <div class="param-value">${pk.Cmax.toFixed(2)}</div>
            <div class="param-label">Cmax</div>
            <div class="param-unit">${pk.unit}</div>
        </div>
        <div class="pk-param-card">
            <div class="param-value">${pk.Tmax.toFixed(1)}</div>
            <div class="param-label">Tmax</div>
            <div class="param-unit">соат</div>
        </div>
        <div class="pk-param-card">
            <div class="param-value">${pk.AUC.toFixed(1)}</div>
            <div class="param-label">AUC₀₋∞</div>
            <div class="param-unit">${pk.unit}·соат</div>
        </div>
        <div class="pk-param-card">
            <div class="param-value">${pk.halfLife}</div>
            <div class="param-label">T½</div>
            <div class="param-unit">соат</div>
        </div>
        <div class="pk-param-card">
            <div class="param-value">${(pk.F * 100).toFixed(0)}%</div>
            <div class="param-label">Биомавжудлик</div>
            <div class="param-unit">F</div>
        </div>
        <div class="pk-param-card">
            <div class="param-value">${pk.Vd.toFixed(1)}</div>
            <div class="param-label">Тарқалиш ҳажми</div>
            <div class="param-unit">Л</div>
        </div>
        <div class="pk-param-card">
            <div class="param-value">${pk.ka.toFixed(2)}</div>
            <div class="param-label">ka (сўрилиш)</div>
            <div class="param-unit">соат⁻¹</div>
        </div>
        <div class="pk-param-card">
            <div class="param-value">${pk.ke.toFixed(3)}</div>
            <div class="param-label">ke (чиқариш)</div>
            <div class="param-unit">соат⁻¹</div>
        </div>
    `;

    // === Chart ===
    renderPKChart(evaluation.concentrationCurve);

    // === ТЕХНОЛОГИК ПРОГНОЗ ===
    const tech = evaluation.techPrediction;
    document.getElementById('pred_techScore').innerHTML = `
        <div class="pred-score-big">
            <div class="score-number" style="color:${tech.grade.color}">${tech.totalScore}</div>
            <div class="score-grade" style="background:${tech.grade.color}15;color:${tech.grade.color};border:1px solid ${tech.grade.color}30">🔧 ${tech.grade.letter} — ${tech.grade.label}</div>
        </div>
    `;

    document.getElementById('pred_techCriteria').innerHTML = Object.entries(tech.criteria).map(([key, crit]) => {
        const pct = (crit.score * 100).toFixed(0);
        const color = crit.score >= 0.8 ? 'var(--accent-emerald)' : crit.score >= 0.6 ? 'var(--accent-amber)' : 'var(--accent-rose)';
        return `
        <div class="criterion-card">
            <div class="criterion-header">
                <span class="criterion-name">${crit.icon} ${crit.name}</span>
                <span class="criterion-score" style="color:${color}">${pct}%</span>
            </div>
            <div class="criterion-bar"><div class="criterion-bar-fill" style="width:${pct}%;background:${color}"></div></div>
            <div class="criterion-details">${crit.details.join('<br>')}</div>
        </div>`;
    }).join('');

    // === ТАРКИБ ЖАДВАЛИ ===
    const ai = evaluation.activeIngredient;
    let compHtml = `<table class="composition-table">
        <thead><tr><th>Модда</th><th>Тоифа</th><th>Миқдор</th><th>Бўлим</th></tr></thead><tbody>`;
    // Фаол модда
    compHtml += `<tr class="active-row comp-link" onclick="goToActiveIngredientCard('${df.activeIngredientId}')" title="Фаол моддалар базасида очиш">
        <td><strong class="comp-link-text">${ai.nameUz || ai.name} ‣</strong><br><small style="color:var(--text-muted)">${ai.name}</small></td>
        <td><span class="category-badge" style="background:rgba(16,185,129,0.15);color:#10b981">Фаол модда</span></td>
        <td><strong>${df.dose || '—'} мг</strong></td>
        <td>Ядро</td>
    </tr>`;
    // Ёрдамчи моддалар
    (evaluation.excipients || []).forEach(exc => {
        const cats = (exc.data.categories || []).map(c => EXCIPIENT_CATEGORIES[c]?.name || c).join(', ');
        compHtml += `<tr class="comp-link" onclick="goToExcipientCard('${exc.id}')" title="Ёрдамчи моддалар базасида очиш">
            <td><strong class="comp-link-text">${exc.data.nameUz || exc.data.name} ‣</strong><br><small style="color:var(--text-muted)">${exc.data.name}</small></td>
            <td><span class="category-badge">${cats || '—'}</span></td>
            <td><strong>${exc.amount}%</strong></td>
            <td>Ядро</td>
        </tr>`;
    });
    // Қобиқ моддалари
    (evaluation.coatingMaterials || []).forEach(exc => {
        const cats = (exc.data.categories || []).map(c => EXCIPIENT_CATEGORIES[c]?.name || c).join(', ');
        compHtml += `<tr class="comp-link" onclick="goToExcipientCard('${exc.id}')" title="Ёрдамчи моддалар базасида очиш">
            <td><strong class="comp-link-text">${exc.data.nameUz || exc.data.name} ‣</strong><br><small style="color:var(--text-muted)">${exc.data.name}</small></td>
            <td><span class="category-badge" style="background:rgba(139,92,246,0.15);color:#a78bfa">${cats || 'Қобиқ'}</span></td>
            <td><strong>${exc.amount}%</strong></td>
            <td>Қобиқ</td>
        </tr>`;
    });
    compHtml += '</tbody></table>';
    document.getElementById('pred_compositionTable').innerHTML = compHtml;

    // === ТЕХНОЛОГИК ТАВСИЯЛАР ===
    document.getElementById('pred_techRecommendations').innerHTML = `
        <h3 style="color:var(--accent-amber);margin-bottom:0.8rem">🔧 Технологик тавсиялар</h3>
        <ul>${evaluation.techRecommendations.map(r => `<li>${r}</li>`).join('')}</ul>
    `;

    // === ТЕХНОЛОГИК РАДАР ===
    renderTechRadarChart(evaluation.techPrediction);

    // === Body Stages ===
    document.getElementById('pred_stagesTimeline').innerHTML = evaluation.bodyStages.map(s => `
        <div class="stage-item">
            <div class="stage-icon">${s.icon}</div>
            <div class="stage-name">${s.name}</div>
            <div class="stage-time">${s.time}</div>
            <div class="stage-desc">${s.description}</div>
        </div>
    `).join('');

    // === Dissolution ===
    const diss = evaluation.dissolutionPrediction;
    document.getElementById('pred_dissolution').innerHTML = `
        <h3 style="color:var(--accent-cyan);margin-bottom:0.8rem">💧 Эриш прогнози</h3>
        <div style="display:flex;gap:20px;align-items:center;flex-wrap:wrap">
            <div style="text-align:center">
                <div style="font-size:2rem;font-weight:800;color:${diss.meetsUSP ? 'var(--accent-emerald)' : 'var(--accent-amber)'}">${diss.rate30min}%</div>
                <div style="font-size:0.75rem;color:var(--text-muted)">30 дақиқада</div>
            </div>
            <div style="text-align:center">
                <div style="font-size:2rem;font-weight:800;color:var(--accent-cyan)">${diss.rate60min}%</div>
                <div style="font-size:0.75rem;color:var(--text-muted)">60 дақиқада</div>
            </div>
            <div style="flex:1;font-size:0.85rem;color:var(--text-secondary)">${diss.description}</div>
        </div>
    `;

    // === Recommendations ===
    document.getElementById('pred_recommendations').innerHTML = `
        <h3 style="color:var(--accent-emerald);margin-bottom:0.8rem">💡 Хулоса ва тавсиялар</h3>
        <ul>${evaluation.summary.map(s => `<li>${s}</li>`).join('')}</ul>
    `;

    modal.classList.add('active');
}

function renderPKChart(curveData) {
    if (_pkChartInstance) {
        _pkChartInstance.destroy();
        _pkChartInstance = null;
    }

    const ctx = document.getElementById('pkChart');
    if (!ctx || typeof Chart === 'undefined') return;

    _pkChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: curveData.labels,
            datasets: [
                {
                    label: 'Концентрация (мг/л)',
                    data: curveData.data,
                    borderColor: '#06b6d4',
                    backgroundColor: 'rgba(6, 182, 212, 0.1)',
                    fill: true,
                    tension: 0.4,
                    pointRadius: 0,
                    borderWidth: 2
                },
                {
                    label: 'MEC (мин. самарали)',
                    data: curveData.labels.map(() => curveData.MEC),
                    borderColor: '#10b981',
                    borderDash: [8, 4],
                    pointRadius: 0,
                    borderWidth: 1.5,
                    fill: false
                },
                {
                    label: 'MTC (макс. токсик)',
                    data: curveData.labels.map(() => curveData.MTC),
                    borderColor: '#ef4444',
                    borderDash: [8, 4],
                    pointRadius: 0,
                    borderWidth: 1.5,
                    fill: false
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: { color: '#94a3b8', font: { size: 11 } }
                },
                tooltip: {
                    callbacks: {
                        label: ctx => `${ctx.dataset.label}: ${ctx.parsed.y.toFixed(3)} мг/л`
                    }
                }
            },
            scales: {
                x: {
                    title: { display: true, text: 'Вақт (соат)', color: '#94a3b8' },
                    ticks: { color: '#64748b', maxTicksLimit: 15 },
                    grid: { color: 'rgba(148,163,184,0.06)' }
                },
                y: {
                    title: { display: true, text: 'Концентрация (мг/л)', color: '#94a3b8' },
                    ticks: { color: '#64748b' },
                    grid: { color: 'rgba(148,163,184,0.06)' },
                    beginAtZero: true
                }
            }
        }
    });
}

function closePredictionModal() {
    document.getElementById('dosagePredictionModal').classList.remove('active');
    if (_pkChartInstance) {
        _pkChartInstance.destroy();
        _pkChartInstance = null;
    }
    if (_techRadarChartInstance) {
        _techRadarChartInstance.destroy();
        _techRadarChartInstance = null;
    }
}

document.getElementById('dosagePredictionModal')?.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal-overlay')) closePredictionModal();
});

function renderTechRadarChart(techPrediction) {
    if (_techRadarChartInstance) {
        _techRadarChartInstance.destroy();
        _techRadarChartInstance = null;
    }

    const ctx = document.getElementById('techRadarChart');
    if (!ctx || typeof Chart === 'undefined') return;

    const labels = Object.values(techPrediction.criteria).map(c => c.name);
    const scores = Object.values(techPrediction.criteria).map(c => Math.round(c.score * 100));
    const icons = Object.values(techPrediction.criteria).map(c => c.icon);

    _techRadarChartInstance = new Chart(ctx, {
        type: 'radar',
        data: {
            labels: labels.map((l, i) => `${icons[i]} ${l}`),
            datasets: [{
                label: 'Технологик параметрлар',
                data: scores,
                backgroundColor: 'rgba(245, 158, 11, 0.15)',
                borderColor: '#f59e0b',
                borderWidth: 2,
                pointBackgroundColor: scores.map(s => s >= 80 ? '#10b981' : s >= 60 ? '#f59e0b' : '#ef4444'),
                pointBorderColor: '#1e293b',
                pointBorderWidth: 2,
                pointRadius: 5,
                pointHoverRadius: 7
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: (ctx) => `${ctx.label}: ${ctx.parsed.r}%`
                    }
                }
            },
            scales: {
                r: {
                    min: 0,
                    max: 100,
                    ticks: {
                        stepSize: 20,
                        color: '#64748b',
                        backdropColor: 'transparent',
                        font: { size: 10 }
                    },
                    pointLabels: {
                        color: '#94a3b8',
                        font: { size: 11, weight: '600' }
                    },
                    grid: {
                        color: 'rgba(148, 163, 184, 0.1)'
                    },
                    angleLines: {
                        color: 'rgba(148, 163, 184, 0.08)'
                    }
                }
            }
        }
    });
}

// ==================== ТАРКИБ ИНТЕРАКТИВ НАВИГАЦИЯ ====================

function goToActiveIngredientCard(aiId) {
    closePredictionModal();
    showPage('activeIngredientDb');
    setTimeout(() => {
        const grid = document.getElementById('activeIngredientGrid');
        if (!grid) return;
        const cards = grid.querySelectorAll('.active-ingredient-card');
        cards.forEach(card => {
            card.classList.remove('card-highlight');
            const editBtn = card.querySelector('.btn-edit');
            if (editBtn && editBtn.getAttribute('onclick')?.includes(aiId)) {
                card.classList.add('card-highlight');
                card.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        });
    }, 200);
}

function goToExcipientCard(excId) {
    closePredictionModal();
    showPage('excipientDb');
    setTimeout(() => {
        const grid = document.getElementById('excipientGrid');
        if (!grid) return;
        const cards = grid.querySelectorAll('.excipient-card');
        cards.forEach(card => {
            card.classList.remove('card-highlight');
            const editBtn = card.querySelector('.btn-edit');
            if (editBtn && editBtn.getAttribute('onclick')?.includes(excId)) {
                card.classList.add('card-highlight');
                card.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        });
    }, 200);
}
