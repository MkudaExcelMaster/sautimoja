// CDN ya Supabase lazima iwe kwenye index.html au uimport Supabase client
const SUPABASE_URL = "https://nkdvoqbbzgjdkvvccbej.supabase.co";
const SUPABASE_KEY = "sb_publishable__6o1FK6fIdXD9st9G8QJ9w_ZLqH6lxC";

// Kuanzisha Supabase Client
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const membersContainer = document.getElementById("membersContainer");
let membersData = {};
let currentUser = null;
let currentKatibaDoc = null;

const KATIBA_DOC_ID = "katiba_kuu";
const KATIBA_BUCKET = "katiba";
const KATIBA_STORAGE_PATH = "katiba/katiba_ya_kikundi.pdf";

/* =====================================
   FORMAT NUMBER
===================================== */
function formatNumber(value) {
    return Number(value || 0).toLocaleString();
}

/* =====================================
   LOAD MEMBERS FROM SUPABASE (Database)
===================================== */
async function loadMembersFromSupabase() {
    try {
        console.log("Inapakua data kutoka Supabase...");

        const { data, error } = await db
            .from("members")
            .select("*")
            .order("id", { ascending: true });

        if (error) {
            throw error;
        }

        membersData = {};

        if (data && data.length > 0) {
            data.forEach(row => {
                const memberId = String(row.id).padStart(3, "0");
                membersData[memberId] = {
                    name: row.name || "",
                    phone: row.phone || "",
                    gender: row.gender || "",
                    joinDate: row.created_at || row.updated_at || "",
                    birthDate: row.dob || "",
                    mrithi: row.guardian || "",
                    photo: row.photo_url || "",

                    hisaAnzia: Number(row.hisa_anzia || 0),
                    afya: Number(row.afya_leo || 0),
                    jamii: Number(row.jamii_leo || 0),
                    faini1: Number(row.faini_1 || 0),
                    faini2: Number(row.faini_2 || 0),
                    faini3: Number(row.faini_3 || 0),
                    fainiLipwa: Number(row.faini_lipwa_leo || 0),
                    mkopoHisa: Number(row.mkopo_hisa_mpya || 0),
                    hisaLipwa: Number(row.hisa_inayolipwa_leo || 0),
                    mkopoJamii: Number(row.mkopo_jamii_mpya || 0),
                    jamiiLipwa: Number(row.jamii_inayolipwa_leo || 0)
                };
            });
            console.log("Data za Supabase zimepakiwa kikamilifu!");
        } else {
            console.warn("Hakuna data kwenye Supabase bado.");
        }

        initializeApp();

    } catch (error) {
        console.error("Hitilafu wakati wa kusoma Supabase:", error.message);
        alert("Imeshindwa kuvuta data kutoka mtandaoni: " + error.message);
        initializeApp();
    }
}

/* =====================================
   KATIBA YA KIKUNDI (UPLOAD / UPDATE & READ-ONLY)
===================================== */
async function loadKatibaFromSupabase() {
    const statusEl = document.getElementById("katibaStatusText");
    const viewBtn = document.getElementById("viewKatibaBtn");
    const previewBox = document.getElementById("katibaPreviewBox");
    const frameEl = document.getElementById("katibaFrame");

    try {
        const { data, error } = await db
            .from("group_documents")
            .select("*")
            .eq("id", KATIBA_DOC_ID)
            .maybeSingle();

        if (error) {
            throw error;
        }

        currentKatibaDoc = data || null;

        if (currentKatibaDoc && currentKatibaDoc.file_url) {
            const updatedLabel = currentKatibaDoc.updated_at
                ? new Date(currentKatibaDoc.updated_at).toLocaleDateString()
                : "";

            if (statusEl) {
                statusEl.textContent =
                    `Katiba inapatikana (Read-Only): ${currentKatibaDoc.file_name || "Katiba.pdf"}` +
                    (updatedLabel ? ` • Imesasishwa: ${updatedLabel}` : "");
            }

            if (viewBtn) {
                viewBtn.href = currentKatibaDoc.file_url;
                viewBtn.style.display = "inline-block";
            }

            if (frameEl && previewBox) {
                frameEl.src = `${currentKatibaDoc.file_url}#toolbar=0&navpanes=0`;
                previewBox.style.display = "block";
            }
        } else {
            if (statusEl) {
                statusEl.textContent = "Katiba ya PDF bado haijapakiwa kwenye mfumo.";
            }
            if (viewBtn) {
                viewBtn.href = "#";
                viewBtn.style.display = "none";
            }
            if (frameEl) {
                frameEl.src = "";
            }
            if (previewBox) {
                previewBox.style.display = "none";
            }
        }
    } catch (err) {
        console.error("Hitilafu kuvuta Katiba:", err.message);
        if (statusEl) {
            statusEl.textContent = "Imeshindwa kupakia taarifa za Katiba kwa sasa.";
        }
    }
}

async function handleUploadOrUpdateKatiba() {
    if (!currentUser || currentUser.role !== "admin") {
        alert("Kupakia au kusasisha Katiba kunaruhusiwa kwa Admin pekee!");
        return;
    }

    const fileInput = document.getElementById("katibaFileInput");
    const uploadBtn = document.getElementById("uploadKatibaBtn");
    const file = fileInput?.files?.[0];

    if (!file) {
        alert("Tafadhali chagua faili la PDF la Katiba kwanza.");
        return;
    }

    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
        alert("Tafadhali chagua faili la aina ya PDF pekee (.pdf).");
        return;
    }

    const maxBytes = 10 * 1024 * 1024; // 10 MB
    if (file.size > maxBytes) {
        alert("Ukubwa wa faili la Katiba usizidi 10 MB.");
        return;
    }

    if (uploadBtn) {
        uploadBtn.disabled = true;
        uploadBtn.textContent = "⏳ Inapakia...";
    }

    try {
        const { error: uploadError } = await db.storage
            .from(KATIBA_BUCKET)
            .upload(KATIBA_STORAGE_PATH, file, {
                contentType: "application/pdf",
                upsert: true
            });

        if (uploadError) {
            throw uploadError;
        }

        const { data: publicUrlData } = db.storage
            .from(KATIBA_BUCKET)
            .getPublicUrl(KATIBA_STORAGE_PATH);

        const baseUrl = publicUrlData?.publicUrl || "";
        const versionedUrl = baseUrl ? `${baseUrl}?v=${Date.now()}` : "";

        const { error: dbError } = await db
            .from("group_documents")
            .upsert([{
                id: KATIBA_DOC_ID,
                title: "Katiba ya Kikundi",
                file_name: file.name,
                file_url: versionedUrl,
                storage_path: KATIBA_STORAGE_PATH,
                updated_at: new Date().toISOString(),
                updated_by: currentUser.name || String(currentUser.id || "admin")
            }]);

        if (dbError) {
            throw dbError;
        }

        if (fileInput) fileInput.value = "";
        await loadKatibaFromSupabase();
        alert("Katiba (PDF) imepakiwa / kusasishwa kikamilifu na sasa inaonekana kwa wanachama wote!");
    } catch (err) {
        alert("Hitilafu wakati wa kupakia Katiba: " + err.message);
    } finally {
        if (uploadBtn) {
            uploadBtn.disabled = false;
            uploadBtn.textContent = "⬆️ Upload / Update Katiba";
        }
    }
}

async function handleDeleteKatiba() {
    if (!currentUser || currentUser.role !== "admin") {
        alert("Kufuta Katiba kunaruhusiwa kwa Admin pekee!");
        return;
    }

    if (!currentKatibaDoc || !currentKatibaDoc.file_url) {
        alert("Hakuna Katiba iliyopakiwa ya kufuta.");
        return;
    }

    const confirmed = confirm(
        `Una uhakika unataka kufuta Katiba (${currentKatibaDoc.file_name || "Katiba.pdf"})?\n\n` +
        `Hatua hii itaiondoa Katiba kwa wanachama wote.`
    );
    if (!confirmed) return;

    const deleteBtn = document.getElementById("deleteKatibaBtn");
    const uploadBtn = document.getElementById("uploadKatibaBtn");
    if (deleteBtn) {
        deleteBtn.disabled = true;
        deleteBtn.textContent = "⏳ Inafuta...";
    }
    if (uploadBtn) uploadBtn.disabled = true;

    try {
        const pathToRemove = currentKatibaDoc.storage_path || KATIBA_STORAGE_PATH;

        const { error: storageError } = await db.storage
            .from(KATIBA_BUCKET)
            .remove([pathToRemove]);

        if (storageError) {
            throw storageError;
        }

        const { error: dbError } = await db
            .from("group_documents")
            .delete()
            .eq("id", KATIBA_DOC_ID);

        if (dbError) {
            throw dbError;
        }

        currentKatibaDoc = null;
        await loadKatibaFromSupabase();
        syncKatibaPermissions();
        alert("Katiba imefutwa kikamilifu.");
    } catch (err) {
        alert("Hitilafu wakati wa kufuta Katiba: " + err.message);
    } finally {
        if (deleteBtn) {
            deleteBtn.disabled = false;
            deleteBtn.textContent = "🗑️ Delete Katiba";
        }
        if (uploadBtn) uploadBtn.disabled = false;
    }
}

function syncKatibaPermissions() {
    const isAdmin = Boolean(currentUser && currentUser.role === "admin");
    const katibaSection = document.getElementById("katibaSection");
    const adminControls = document.getElementById("adminKatibaControls");
    const fileInput = document.getElementById("katibaFileInput");
    const uploadBtn = document.getElementById("uploadKatibaBtn");
    const deleteBtn = document.getElementById("deleteKatibaBtn");

    if (katibaSection) {
        katibaSection.style.display = currentUser ? "block" : "none";
    }
    if (adminControls) {
        adminControls.style.display = isAdmin ? "flex" : "none";
    }
    if (fileInput) {
        fileInput.disabled = !isAdmin;
    }
    if (uploadBtn) {
        uploadBtn.disabled = !isAdmin;
    }
    if (deleteBtn) {
        const hasKatiba = Boolean(currentKatibaDoc && currentKatibaDoc.file_url);
        deleteBtn.style.display = isAdmin && hasKatiba ? "inline-block" : "none";
        deleteBtn.disabled = !isAdmin || !hasKatiba;
    }
}

/* =====================================
   ADD NEW MEMBER MODAL (ADMIN PEKEE)
===================================== */
function findNextAvailableMemberId() {
    for (let i = 1; i <= 120; i++) {
        const memberId = String(i).padStart(3, "0");
        const existing = membersData[memberId] || {};
        const nameVal = (existing.name || "").trim();
        const phoneVal = (existing.phone || "").trim();

        const hasData =
            Boolean(nameVal) ||
            Boolean(phoneVal) ||
            Number(existing.hisaAnzia || 0) > 0 ||
            Number(existing.afya || 0) > 0 ||
            Number(existing.jamii || 0) > 0 ||
            Number(existing.mkopoHisa || 0) > 0 ||
            Number(existing.mkopoJamii || 0) > 0;

        if (!hasData) {
            return memberId;
        }
    }
    return null;
}

function openAddMemberFlow() {
    if (!currentUser || currentUser.role !== "admin") {
        alert("Kitendo cha kuongeza mwanachama kinaruhusiwa kwa Admin pekee!");
        return;
    }

    const nextId = findNextAvailableMemberId();
    if (!nextId) {
        alert("Nafasi zote za wanachama (001–120) zimejaa.");
        return;
    }

    const modal = document.getElementById("addMemberModal");
    const idLabel = document.getElementById("modalNextMemberId");
    const form = document.getElementById("addMemberForm");

    if (form) form.reset();
    if (idLabel) idLabel.textContent = nextId;
    if (modal) {
        modal.dataset.targetMemberId = nextId;
        modal.style.display = "flex";
    }

    setTimeout(() => {
        document.getElementById("newMemberName")?.focus();
    }, 50);
}

function closeAddMemberModal() {
    const modal = document.getElementById("addMemberModal");
    if (modal) {
        modal.style.display = "none";
    }
}

async function saveNewMemberFromModal(event) {
    event.preventDefault();

    if (!currentUser || currentUser.role !== "admin") {
        alert("Kitendo hiki kinaruhusiwa kwa Admin pekee!");
        return;
    }

    const modal = document.getElementById("addMemberModal");
    const memberId = modal?.dataset?.targetMemberId || findNextAvailableMemberId();
    if (!memberId) {
        alert("Hakuna nafasi ya mwanachama mpya iliyopatikana.");
        return;
    }

    const name = document.getElementById("newMemberName")?.value.trim() || "";
    const phone = document.getElementById("newMemberPhone")?.value.trim() || "";
    const gender = document.getElementById("newMemberGender")?.value || "";
    const dobRaw = document.getElementById("newMemberDob")?.value || "";
    const guardian = document.getElementById("newMemberGuardian")?.value.trim() || "";
    const hisaAnzia = Math.max(0, Number(document.getElementById("newMemberInitialShares")?.value || 0));

    if (!name) {
        alert("Tafadhali weka Jina Kamili la mwanachama.");
        return;
    }

    const saveBtn = document.getElementById("saveNewMemberModalBtn");
    if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.textContent = "⏳ Inahifadhi...";
    }

    const rawId = parseInt(memberId, 10);
    const existing = membersData[memberId] || {};

    const payload = {
        id: rawId,
        name,
        phone,
        gender,
        dob: dobRaw ? dobRaw : null,
        guardian,
        photo_url: existing.photo || "",
        hisa_anzia: hisaAnzia,
        afya_leo: 0,
        jamii_leo: 0,
        faini_1: 0,
        faini_2: 0,
        faini_3: 0,
        faini_lipwa_leo: 0,
        mkopo_hisa_mpya: 0,
        hisa_inayolipwa_leo: 0,
        mkopo_jamii_mpya: 0,
        jamii_inayolipwa_leo: 0,
        updated_at: new Date().toISOString()
    };

    try {
        const { error } = await db.from("members").upsert([payload]);
        if (error) throw error;

        closeAddMemberModal();
        await loadMembersFromSupabase();

        const createdCard = document.querySelector(`[data-member="${memberId}"]`);
        if (createdCard) {
            createdCard.scrollIntoView({ behavior: "smooth", block: "center" });
        }

        alert(`Mwanachama mpya "${name}" (Namba ${memberId}) amehifadhiwa kikamilifu kwenye Supabase!`);
    } catch (err) {
        alert("Hitilafu wakati wa kuhifadhi mwanachama mpya: " + err.message);
    } finally {
        if (saveBtn) {
            saveBtn.disabled = false;
            saveBtn.textContent = "💾 Hifadhi Mwanachama Mpya";
        }
    }
}

/* =====================================
   CREATE MEMBERS CARDS (Kujenga Kadi 120)
===================================== */
function createMembersCards() {
    membersContainer.innerHTML = "";
    const fragment = document.createDocumentFragment();

    for (let i = 1; i <= 120; i++) {
        const memberId = String(i).padStart(3, "0");
        const data = membersData[memberId] || {};
        const card = document.createElement("div");
        card.className = "member-card";
        card.setAttribute("data-member", memberId);

        const imageSrc = data.photo
            ? data.photo
            : "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100' viewBox='0 0 24 24' fill='%23ccc'><path d='M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z'/></svg>";

        const formattedJoinDate = data.joinDate ? String(data.joinDate).split("T")[0] : "";
        const formattedBirthDate = data.birthDate ? String(data.birthDate).split("T")[0] : "";

        card.innerHTML = `
            <div class="member-header">
                <div class="member-photo">
                    <img id="photo-${memberId}" src="${imageSrc}" alt="Photo" style="width:100px; height:100px; object-fit:cover; border-radius:50%;">
                </div>
                <div class="member-info">
                    <h2>Mwanakikundi ${memberId}</h2>
                    <input type="text" class="member-name" placeholder="Jina la Mwanachama" value="${data.name || ""}">
                    <input type="text" class="member-phone" placeholder="Namba ya Simu" value="${data.phone || ""}">
                    <div style="display: flex; gap: 5px;">
                        <select class="member-gender" style="flex: 1;">
                            <option value="">Chagua Jinsia</option>
                            <option value="Mwanaume" ${data.gender === "Mwanaume" ? "selected" : ""}>Mwanaume</option>
                            <option value="Mwanamke" ${data.gender === "Mwanamke" ? "selected" : ""}>Mwanamke</option>
                        </select>
                        <input type="date" class="join-date" title="Tarehe ya Kujiunga" value="${formattedJoinDate}" style="flex: 1;">
                    </div>
                    <div style="display: flex; gap: 5px; margin-top: 5px;">
                        <input type="date" class="member-birthdate" placeholder="Tarehe ya Kuzaliwa" value="${formattedBirthDate}" style="flex: 1;" title="Tarehe ya Kuzaliwa">
                        <input type="text" class="member-mrithi" placeholder="Jina la Mrithi" value="${data.mrithi || ""}" style="flex: 1;" title="Jina la Mrithi">
                    </div>
                    <input type="file" class="member-photo-input" accept="image/*" style="margin-top:5px;">
                </div>
            </div>

            <div class="member-summary">
                <div class="member-results">
                    <h3>MATOKEO YA MWANACHAMA (JUMLA KUU)</h3>
                    <div class="results-grid">
                        <p>Hisa Zote: <span class="resultTotalShares">0</span></p>
                        <p>Afya: <span class="resultHealth">0</span></p>
                        <p>Jamii: <span class="resultCommunity">0</span></p>
                        <p>Faini Zote: <span class="resultFines">0</span></p>
                        <p>Faini Zilizolipwa: <span class="resultFinesPaid">0</span></p>
                        <p>Deni la Mkopo Hisa: <span class="resultDebtShares">0</span></p>
                        <p>Deni la Mkopo Jamii: <span class="resultDebtCommunity">0</span></p>
                        <p>Mikopo Yote: <span class="resultLoans">0</span></p>
                        <p>Marejesho Yote: <span class="resultPaid">0</span></p>
                        <p>Deni Lililobaki: <span class="resultDebt">0</span></p>
                    </div>

                    <h4 style="margin-top:15px; color:#2563EB;">INGIZA DATA ZA LEO / WIKI HII:</h4>
                    <div class="grid">
                        <div><label>Hisa Anzia (Jumla)</label><input type="number" class="hisaAnzia" value="${data.hisaAnzia || 0}" disabled></div>
                        <div><label>Hisa ya Leo (+)</label><input type="number" class="hisaWiki" value="0"></div>
                        <div><label>Afya ya Leo (+)</label><input type="number" class="afya" value="0"></div>
                        <div><label>Jamii ya Leo (+)</label><input type="number" class="jamii" value="0"></div>
                        <div><label>Faini I (+)</label><input type="number" class="faini1" value="0"></div>
                        <div><label>Faini II (+)</label><input type="number" class="faini2" value="0"></div>
                        <div><label>Faini III (+)</label><input type="number" class="faini3" value="0"></div>
                        <div><label>Faini Inayolipwa Leo (-)</label><input type="number" class="fainiLipwa" value="0"></div>
                        <div><label>Mkopo Hisa Mpya (+)</label><input type="number" class="mkopoHisa" value="0"></div>
                        <div><label>Hisa Inayolipwa Leo (+)</label><input type="number" class="hisaLipwa" value="0"></div>
                        <div><label>Mkopo Jamii Mpya (+)</label><input type="number" class="mkopoJamii" value="0"></div>
                        <div><label>Jamii Inayolipwa Leo (+)</label><input type="number" class="jamiiLipwa" value="0"></div>
                    </div>

                    <button type="button" class="save-member" style="background-color: #10B981; color: white; border: none; padding: 8px 12px; cursor: pointer; border-radius: 4px; margin-top: 10px; width: 100%;">
                        💾 Funga & Hifadhi Supabase
                    </button>

                    <div class="field-reset-actions" style="display: flex; gap: 6px; margin-top: 6px;">
                        <button
                            type="button"
                            class="reset-field-btn"
                            data-reset-field="shares"
                            style="flex: 1; background-color: #0284C7; color: white; border: none; padding: 8px 6px; cursor: pointer; border-radius: 4px; font-size: 12px;">
                            🔄 Reset Hisa
                        </button>
                        <button
                            type="button"
                            class="reset-field-btn"
                            data-reset-field="health"
                            style="flex: 1; background-color: #0D9488; color: white; border: none; padding: 8px 6px; cursor: pointer; border-radius: 4px; font-size: 12px;">
                            🔄 Reset Afya
                        </button>
                        <button
                            type="button"
                            class="reset-field-btn"
                            data-reset-field="community"
                            style="flex: 1; background-color: #7C3AED; color: white; border: none; padding: 8px 6px; cursor: pointer; border-radius: 4px; font-size: 12px;">
                            🔄 Reset Jamii
                        </button>
                    </div>

                    <button
                        type="button"
                        class="reset-fines-btn"
                        style="width: 100%; background-color: #6366F1; color: white; border: none; padding: 8px 10px; cursor: pointer; border-radius: 4px; font-size: 13px; margin-top: 6px;">
                        🔄 Reset Faini
                    </button>

                    <div class="loan-reset-actions" style="display: flex; gap: 6px; margin-top: 6px;">
                        <button
                            type="button"
                            class="reset-loan-btn"
                            data-loan-type="shares"
                            style="flex: 1; background-color: #F59E0B; color: white; border: none; padding: 8px 10px; cursor: pointer; border-radius: 4px; font-size: 13px;">
                            🔄 Reset Mkopo Hisa
                        </button>
                        <button
                            type="button"
                            class="reset-loan-btn"
                            data-loan-type="community"
                            style="flex: 1; background-color: #EF4444; color: white; border: none; padding: 8px 10px; cursor: pointer; border-radius: 4px; font-size: 13px;">
                            🔄 Reset Mkopo Jamii
                        </button>
                    </div>
                </div>
            </div>`;

        fragment.appendChild(card);
    }
    membersContainer.appendChild(fragment);
}

/* =====================================
   EVENT DELEGATION
===================================== */
membersContainer.addEventListener("input", (event) => {
    const card = event.target.closest(".member-card");
    if (!card) return;
    calculateMember(card);
    updateDashboard();
});

membersContainer.addEventListener("change", (event) => {
    const card = event.target.closest(".member-card");
    if (!card) return;

    if (event.target.classList.contains("member-photo-input")) {
        const memberId = card.getAttribute("data-member");
        savePhoto(event, memberId);
    } else {
        saveBasicInfo(card);
    }
});

membersContainer.addEventListener("click", (event) => {
    if (event.target.classList.contains("save-member")) {
        const card = event.target.closest(".member-card");
        const memberId = card.getAttribute("data-member");
        processTodayData(memberId);
    } else if (event.target.closest(".reset-field-btn")) {
        const btn = event.target.closest(".reset-field-btn");
        const card = btn.closest(".member-card");
        const memberId = card.getAttribute("data-member");
        const resetField = btn.getAttribute("data-reset-field");
        resetMemberField(memberId, resetField);
    } else if (event.target.closest(".reset-fines-btn")) {
        const btn = event.target.closest(".reset-fines-btn");
        const card = btn.closest(".member-card");
        const memberId = card.getAttribute("data-member");
        resetMemberFines(memberId);
    } else if (event.target.closest(".reset-loan-btn")) {
        const btn = event.target.closest(".reset-loan-btn");
        const card = btn.closest(".member-card");
        const memberId = card.getAttribute("data-member");
        const loanType = btn.getAttribute("data-loan-type");
        resetMemberLoan(memberId, loanType);
    }
});

/* =====================================
   RESET HISA, AFYA AU JAMII (ADMIN PEKEE)
===================================== */
async function resetMemberField(memberId, fieldType) {
    if (!currentUser || currentUser.role !== "admin") {
        alert("Kitendo hiki kinaruhusiwa kwa Admin pekee!");
        return;
    }

    const fieldMap = {
        shares: {
            label: "Hisa Zote",
            currentValue: (existing, card) =>
                (existing.hisaAnzia || 0) + Number(card.querySelector(".hisaWiki")?.value || 0),
            stateKey: "hisaAnzia",
            dbColumn: "hisa_anzia",
            inputSelector: ".hisaWiki",
            disabledInputSelector: ".hisaAnzia"
        },
        health: {
            label: "Afya",
            currentValue: (existing, card) =>
                (existing.afya || 0) + Number(card.querySelector(".afya")?.value || 0),
            stateKey: "afya",
            dbColumn: "afya_leo",
            inputSelector: ".afya",
            disabledInputSelector: null
        },
        community: {
            label: "Jamii",
            currentValue: (existing, card) =>
                (existing.jamii || 0) + Number(card.querySelector(".jamii")?.value || 0),
            stateKey: "jamii",
            dbColumn: "jamii_leo",
            inputSelector: ".jamii",
            disabledInputSelector: null
        }
    };

    const config = fieldMap[fieldType];
    if (!config) {
        console.warn("Aina ya reset haijatambuliwa:", fieldType);
        return;
    }

    const card = document.querySelector(`[data-member="${memberId}"]`);
    if (!card) return;

    const existing = membersData[memberId] || {};
    const rawId = String(parseInt(memberId, 10));
    const memberName = existing.name || `Mwanakikundi ${memberId}`;
    const currentAmount = config.currentValue(existing, card);

    const confirmed = confirm(
        `Thibitisha ku-reset ${config.label} (sasa: ${formatNumber(currentAmount)}) kwa ${memberName} (${memberId})?`
    );
    if (!confirmed) return;

    const dobValue = card.querySelector(".member-birthdate")?.value;
    const dob = dobValue ? dobValue : (existing.birthDate || null);

    const payload = {
        id: rawId,
        name: card.querySelector(".member-name")?.value ?? existing.name ?? "",
        phone: card.querySelector(".member-phone")?.value ?? existing.phone ?? "",
        gender: card.querySelector(".member-gender")?.value ?? existing.gender ?? "",
        dob,
        guardian: card.querySelector(".member-mrithi")?.value ?? existing.mrithi ?? "",
        photo_url: existing.photo || "",
        hisa_anzia: existing.hisaAnzia || 0,
        afya_leo: existing.afya || 0,
        jamii_leo: existing.jamii || 0,
        faini_1: existing.faini1 || 0,
        faini_2: existing.faini2 || 0,
        faini_3: existing.faini3 || 0,
        faini_lipwa_leo: existing.fainiLipwa || 0,
        mkopo_hisa_mpya: existing.mkopoHisa || 0,
        hisa_inayolipwa_leo: existing.hisaLipwa || 0,
        mkopo_jamii_mpya: existing.mkopoJamii || 0,
        jamii_inayolipwa_leo: existing.jamiiLipwa || 0,
        updated_at: new Date().toISOString()
    };

    payload[config.dbColumn] = 0;

    try {
        const { error } = await db.from("members").upsert([payload]);
        if (error) throw error;

        membersData[memberId] = {
            ...existing,
            [config.stateKey]: 0
        };

        const inputEl = card.querySelector(config.inputSelector);
        if (inputEl) inputEl.value = 0;

        if (config.disabledInputSelector) {
            const disabledEl = card.querySelector(config.disabledInputSelector);
            if (disabledEl) disabledEl.value = 0;
        }

        calculateMember(card);
        updateDashboard();

        alert(`${config.label} ya ${memberName} (${memberId}) ime-reset kikamilifu!`);
    } catch (err) {
        alert(`Hitilafu wakati wa ku-reset ${config.label}: ` + err.message);
    }
}

/* =====================================
   RESET FAINI & MALIPO YA FAINI (ADMIN PEKEE)
===================================== */
async function resetMemberFines(memberId) {
    if (!currentUser || currentUser.role !== "admin") {
        alert("Kitendo hiki kinaruhusiwa kwa Admin pekee!");
        return;
    }

    const card = document.querySelector(`[data-member="${memberId}"]`);
    if (!card) return;

    const existing = membersData[memberId] || {};
    const rawId = String(parseInt(memberId, 10));
    const memberName = existing.name || `Mwanakikundi ${memberId}`;

    const totalFinesRaw =
        (existing.faini1 || 0) + (existing.faini2 || 0) + (existing.faini3 || 0) +
        Number(card.querySelector(".faini1")?.value || 0) +
        Number(card.querySelector(".faini2")?.value || 0) +
        Number(card.querySelector(".faini3")?.value || 0);

    const totalFinesPaid =
        (existing.fainiLipwa || 0) + Number(card.querySelector(".fainiLipwa")?.value || 0);

    const remainingFines = totalFinesRaw - totalFinesPaid;

    const confirmMsg = remainingFines > 0
        ? `ONYO: ${memberName} (${memberId}) bado ana faini inayobaki ya ${formatNumber(remainingFines)}.\n\nUna uhakika unataka ku-reset faini zote na malipo yake?`
        : `Thibitisha ku-reset faini na rekodi ya malipo ya faini kwa ${memberName} (${memberId})?`;

    if (!confirm(confirmMsg)) return;

    const dobValue = card.querySelector(".member-birthdate")?.value;
    const dob = dobValue ? dobValue : (existing.birthDate || null);

    try {
        const { error } = await db
            .from("members")
            .upsert([{
                id: rawId,
                name: card.querySelector(".member-name")?.value ?? existing.name ?? "",
                phone: card.querySelector(".member-phone")?.value ?? existing.phone ?? "",
                gender: card.querySelector(".member-gender")?.value ?? existing.gender ?? "",
                dob,
                guardian: card.querySelector(".member-mrithi")?.value ?? existing.mrithi ?? "",
                photo_url: existing.photo || "",
                hisa_anzia: existing.hisaAnzia || 0,
                afya_leo: existing.afya || 0,
                jamii_leo: existing.jamii || 0,
                faini_1: 0,
                faini_2: 0,
                faini_3: 0,
                faini_lipwa_leo: 0,
                mkopo_hisa_mpya: existing.mkopoHisa || 0,
                hisa_inayolipwa_leo: existing.hisaLipwa || 0,
                mkopo_jamii_mpya: existing.mkopoJamii || 0,
                jamii_inayolipwa_leo: existing.jamiiLipwa || 0,
                updated_at: new Date().toISOString()
            }]);

        if (error) throw error;

        membersData[memberId] = {
            ...existing,
            faini1: 0,
            faini2: 0,
            faini3: 0,
            fainiLipwa: 0
        };

        ["faini1", "faini2", "faini3", "fainiLipwa"].forEach(cls => {
            const el = card.querySelector("." + cls);
            if (el) el.value = 0;
        });

        calculateMember(card);
        updateDashboard();

        alert(`Faini za ${memberName} (${memberId}) zime-reset kikamilifu!`);
    } catch (err) {
        alert("Hitilafu wakati wa ku-reset faini: " + err.message);
    }
}

/* =====================================
   RESET MKOPO HISA AU JAMII (ADMIN PEKEE)
===================================== */
async function resetMemberLoan(memberId, loanType) {
    if (!currentUser || currentUser.role !== "admin") {
        alert("Kitendo hiki kinaruhusiwa kwa Admin pekee!");
        return;
    }

    if (loanType !== "shares" && loanType !== "community") {
        console.warn("Aina ya mkopo haijatambuliwa:", loanType);
        return;
    }

    const card = document.querySelector(`[data-member="${memberId}"]`);
    if (!card) return;

    const existing = membersData[memberId] || {};
    const rawId = String(parseInt(memberId, 10));
    const memberName = existing.name || `Mwanakikundi ${memberId}`;
    const isShares = loanType === "shares";
    const loanLabel = isShares ? "Mkopo Hisa" : "Mkopo Jamii";

    const currentLoan = isShares
        ? (existing.mkopoHisa || 0) + Number(card.querySelector(".mkopoHisa")?.value || 0)
        : (existing.mkopoJamii || 0) + Number(card.querySelector(".mkopoJamii")?.value || 0);

    const currentPaid = isShares
        ? (existing.hisaLipwa || 0) + Number(card.querySelector(".hisaLipwa")?.value || 0)
        : (existing.jamiiLipwa || 0) + Number(card.querySelector(".jamiiLipwa")?.value || 0);

    const currentDebt = currentLoan - currentPaid;

    if (currentDebt > 0) {
        const okWithDebt = confirm(
            `ONYO: ${loanLabel} wa ${memberName} (${memberId}) bado una deni la ${formatNumber(currentDebt)}.\n\n` +
            `Una uhakika unataka ku-reset ${loanLabel} na kuanza upya?`
        );
        if (!okWithDebt) return;
    } else {
        const okClean = confirm(
            `Thibitisha ku-reset ${loanLabel} wa ${memberName} (${memberId}) ili aanze upya na taarifa mpya?`
        );
        if (!okClean) return;
    }

    const nextMkopoHisa = isShares ? 0 : (existing.mkopoHisa || 0);
    const nextHisaLipwa = isShares ? 0 : (existing.hisaLipwa || 0);
    const nextMkopoJamii = !isShares ? 0 : (existing.mkopoJamii || 0);
    const nextJamiiLipwa = !isShares ? 0 : (existing.jamiiLipwa || 0);

    const rawDob = card.querySelector(".member-birthdate")?.value;
    const dob = rawDob ? rawDob : (existing.birthDate || null);

    try {
        const { error } = await db
            .from("members")
            .upsert([{
                id: rawId,
                name: card.querySelector(".member-name")?.value ?? existing.name ?? "",
                phone: card.querySelector(".member-phone")?.value ?? existing.phone ?? "",
                gender: card.querySelector(".member-gender")?.value ?? existing.gender ?? "",
                dob,
                guardian: card.querySelector(".member-mrithi")?.value ?? existing.mrithi ?? "",
                photo_url: existing.photo || "",
                hisa_anzia: existing.hisaAnzia || 0,
                afya_leo: existing.afya || 0,
                jamii_leo: existing.jamii || 0,
                faini_1: existing.faini1 || 0,
                faini_2: existing.faini2 || 0,
                faini_3: existing.faini3 || 0,
                faini_lipwa_leo: existing.fainiLipwa || 0,
                mkopo_hisa_mpya: nextMkopoHisa,
                hisa_inayolipwa_leo: nextHisaLipwa,
                mkopo_jamii_mpya: nextMkopoJamii,
                jamii_inayolipwa_leo: nextJamiiLipwa,
                updated_at: new Date().toISOString()
            }]);

        if (error) throw error;

        membersData[memberId] = {
            ...existing,
            mkopoHisa: nextMkopoHisa,
            hisaLipwa: nextHisaLipwa,
            mkopoJamii: nextMkopoJamii,
            jamiiLipwa: nextJamiiLipwa
        };

        if (isShares) {
            card.querySelector(".mkopoHisa").value = 0;
            card.querySelector(".hisaLipwa").value = 0;
        } else {
            card.querySelector(".mkopoJamii").value = 0;
            card.querySelector(".jamiiLipwa").value = 0;
        }

        calculateMember(card);
        updateDashboard();

        alert(`${loanLabel} wa ${memberName} (${memberId}) ume-reset na kuanza upya kikamilifu!`);
    } catch (err) {
        alert(`Hitilafu wakati wa ku-reset ${loanLabel}: ` + err.message);
    }
}

/* =====================================
   SAVE BASIC INFO TO SUPABASE
===================================== */
async function saveBasicInfo(card) {
    const memberId = card.getAttribute("data-member");
    const rawId = String(parseInt(memberId, 10));
    if (!membersData[memberId]) membersData[memberId] = {};

    const existing = membersData[memberId];

    membersData[memberId].name = card.querySelector(".member-name").value;
    membersData[memberId].phone = card.querySelector(".member-phone").value;
    membersData[memberId].gender = card.querySelector(".member-gender").value;

    const dobValue = card.querySelector(".member-birthdate").value;
    membersData[memberId].birthDate = dobValue;
    membersData[memberId].mrithi = card.querySelector(".member-mrithi").value;

    const { error } = await db
        .from("members")
        .upsert([{
            id: rawId,
            name: membersData[memberId].name,
            phone: membersData[memberId].phone,
            gender: membersData[memberId].gender,
            dob: dobValue ? dobValue : null,
            guardian: membersData[memberId].mrithi,
            photo_url: existing.photo || "",
            hisa_anzia: existing.hisaAnzia || 0,
            afya_leo: existing.afya || 0,
            jamii_leo: existing.jamii || 0,
            faini_1: existing.faini1 || 0,
            faini_2: existing.faini2 || 0,
            faini_3: existing.faini3 || 0,
            faini_lipwa_leo: existing.fainiLipwa || 0,
            mkopo_hisa_mpya: existing.mkopoHisa || 0,
            hisa_inayolipwa_leo: existing.hisaLipwa || 0,
            mkopo_jamii_mpya: existing.mkopoJamii || 0,
            jamii_inayolipwa_leo: existing.jamiiLipwa || 0,
            updated_at: new Date().toISOString()
        }]);

    if (error) {
        console.error("Supabase Save Error:", error.message);
    }
}

/* =====================================
   PROCESS TODAY'S DATA & SAVE TO SUPABASE
===================================== */
async function processTodayData(memberId) {
    const card = document.querySelector(`[data-member="${memberId}"]`);
    if (!card) return;

    const rawId = String(parseInt(memberId, 10));

    const existing = membersData[memberId] || {
        hisaAnzia: 0, afya: 0, jamii: 0, faini1: 0, faini2: 0, faini3: 0, fainiLipwa: 0,
        mkopoHisa: 0, hisaLipwa: 0, mkopoJamii: 0, jamiiLipwa: 0
    };

    const leoHisa = Number(card.querySelector(".hisaWiki")?.value || 0);
    const leoAfya = Number(card.querySelector(".afya")?.value || 0);
    const leoJamii = Number(card.querySelector(".jamii")?.value || 0);
    const leoFaini1 = Number(card.querySelector(".faini1")?.value || 0);
    const leoFaini2 = Number(card.querySelector(".faini2")?.value || 0);
    const leoFaini3 = Number(card.querySelector(".faini3")?.value || 0);
    const leoFainiLipwa = Number(card.querySelector(".fainiLipwa")?.value || 0);
    const leoMkopoHisa = Number(card.querySelector(".mkopoHisa")?.value || 0);
    const leoHisaLipwa = Number(card.querySelector(".hisaLipwa")?.value || 0);
    const leoMkopoJamii = Number(card.querySelector(".mkopoJamii")?.value || 0);
    const leoJamiiLipwa = Number(card.querySelector(".jamiiLipwa")?.value || 0);

    const updatedDataLocal = {
        hisaAnzia: (existing.hisaAnzia || 0) + leoHisa,
        afya: (existing.afya || 0) + leoAfya,
        jamii: (existing.jamii || 0) + leoJamii,
        faini1: (existing.faini1 || 0) + leoFaini1,
        faini2: (existing.faini2 || 0) + leoFaini2,
        faini3: (existing.faini3 || 0) + leoFaini3,
        fainiLipwa: (existing.fainiLipwa || 0) + leoFainiLipwa,
        mkopoHisa: (existing.mkopoHisa || 0) + leoMkopoHisa,
        hisaLipwa: (existing.hisaLipwa || 0) + leoHisaLipwa,
        mkopoJamii: (existing.mkopoJamii || 0) + leoMkopoJamii,
        jamiiLipwa: (existing.jamiiLipwa || 0) + leoJamiiLipwa
    };

    const dobValue = card.querySelector(".member-birthdate").value;

    const payloadSupabase = {
        id: rawId,
        name: card.querySelector(".member-name").value,
        phone: card.querySelector(".member-phone").value,
        gender: card.querySelector(".member-gender").value,
        dob: dobValue ? dobValue : null,
        guardian: card.querySelector(".member-mrithi").value,
        photo_url: existing.photo || "",

        hisa_anzia: updatedDataLocal.hisaAnzia,
        afya_leo: updatedDataLocal.afya,
        jamii_leo: updatedDataLocal.jamii,
        faini_1: updatedDataLocal.faini1,
        faini_2: updatedDataLocal.faini2,
        faini_3: updatedDataLocal.faini3,
        faini_lipwa_leo: updatedDataLocal.fainiLipwa,
        mkopo_hisa_mpya: updatedDataLocal.mkopoHisa,
        hisa_inayolipwa_leo: updatedDataLocal.hisaLipwa,
        mkopo_jamii_mpya: updatedDataLocal.mkopoJamii,
        jamii_inayolipwa_leo: updatedDataLocal.jamiiLipwa,
        updated_at: new Date().toISOString()
    };

    const { error } = await db.from("members").upsert([payloadSupabase]);

    if (error) {
        alert("Hitilafu wakati wa kuhifadhi Supabase: " + error.message);
        return;
    }

    membersData[memberId] = {
        ...membersData[memberId],
        ...updatedDataLocal,
        name: payloadSupabase.name,
        phone: payloadSupabase.phone,
        gender: payloadSupabase.gender,
        birthDate: payloadSupabase.dob,
        mrithi: payloadSupabase.guardian
    };

    card.querySelector(".hisaAnzia").value = membersData[memberId].hisaAnzia;
    card.querySelector(".hisaWiki").value = 0;
    card.querySelector(".afya").value = 0;
    card.querySelector(".jamii").value = 0;
    card.querySelector(".faini1").value = 0;
    card.querySelector(".faini2").value = 0;
    card.querySelector(".faini3").value = 0;
    card.querySelector(".fainiLipwa").value = 0;
    card.querySelector(".mkopoHisa").value = 0;
    card.querySelector(".hisaLipwa").value = 0;
    card.querySelector(".mkopoJamii").value = 0;
    card.querySelector(".jamiiLipwa").value = 0;

    calculateMember(card);
    updateDashboard();

    alert(`Data zote za Mwanakikundi ${memberId} zimehifadhiwa kikamilifu Supabase!`);
}

/* =====================================
   CALCULATE MEMBER
===================================== */
function calculateMember(card) {
    const memberId = card.getAttribute("data-member");
    const mData = membersData[memberId] || {};

    const leoHisaWiki = Number(card.querySelector(".hisaWiki")?.value || 0);
    const leoAfya = Number(card.querySelector(".afya")?.value || 0);
    const leoJamii = Number(card.querySelector(".jamii")?.value || 0);
    const leoF1 = Number(card.querySelector(".faini1")?.value || 0);
    const leoF2 = Number(card.querySelector(".faini2")?.value || 0);
    const leoF3 = Number(card.querySelector(".faini3")?.value || 0);
    const leoFainiLipwa = Number(card.querySelector(".fainiLipwa")?.value || 0);
    const leoMkopoHisa = Number(card.querySelector(".mkopoHisa")?.value || 0);
    const leoHisaLipwa = Number(card.querySelector(".hisaLipwa")?.value || 0);
    const leoMkopoJamii = Number(card.querySelector(".mkopoJamii")?.value || 0);
    const leoJamiiLipwa = Number(card.querySelector(".jamiiLipwa")?.value || 0);

    const totalShares = (mData.hisaAnzia || 0) + leoHisaWiki;
    const totalHealth = (mData.afya || 0) + leoAfya;
    const totalCommunity = (mData.jamii || 0) + leoJamii;

    const totalFinesRaw =
        (mData.faini1 || 0) + (mData.faini2 || 0) + (mData.faini3 || 0) +
        leoF1 + leoF2 + leoF3;
    const totalFinesPaid = (mData.fainiLipwa || 0) + leoFainiLipwa;
    const totalFines = totalFinesRaw - totalFinesPaid;

    const mkopoHisaVal = (mData.mkopoHisa || 0) + leoMkopoHisa;
    const hisaLipwaVal = (mData.hisaLipwa || 0) + leoHisaLipwa;
    const mkopoJamiiVal = (mData.mkopoJamii || 0) + leoMkopoJamii;
    const jamiiLipwaVal = (mData.jamiiLipwa || 0) + leoJamiiLipwa;

    const debtShares = mkopoHisaVal - hisaLipwaVal;
    const debtCommunity = mkopoJamiiVal - jamiiLipwaVal;

    const totalLoans = mkopoHisaVal + mkopoJamiiVal;
    const totalPaid = hisaLipwaVal + jamiiLipwaVal;
    const totalDebt = debtShares + debtCommunity;

    const setRes = (cls, val) => {
        const el = card.querySelector("." + cls);
        if (el) el.textContent = formatNumber(val);
    };

    setRes("resultTotalShares", totalShares);
    setRes("resultHealth", totalHealth);
    setRes("resultCommunity", totalCommunity);
    setRes("resultFines", totalFines);
    setRes("resultFinesPaid", totalFinesPaid);
    setRes("resultDebtShares", debtShares);
    setRes("resultDebtCommunity", debtCommunity);
    setRes("resultLoans", totalLoans);
    setRes("resultPaid", totalPaid);
    setRes("resultDebt", totalDebt);
}

/* =====================================
   DASHBOARD KUU
===================================== */
function updateDashboard() {
    let rawShares = 0, health = 0, rawCommunity = 0, fines = 0, finesPaid = 0;
    let loanShares = 0, sharesPaid = 0, loanCommunity = 0, communityPaid = 0;

    Object.keys(membersData).forEach(memberId => {
        const mData = membersData[memberId] || {};
        const card = document.querySelector(`[data-member="${memberId}"]`);

        const leoHisaWiki = card ? Number(card.querySelector(".hisaWiki")?.value || 0) : 0;
        const leoAfya = card ? Number(card.querySelector(".afya")?.value || 0) : 0;
        const leoJamii = card ? Number(card.querySelector(".jamii")?.value || 0) : 0;
        const leoF1 = card ? Number(card.querySelector(".faini1")?.value || 0) : 0;
        const leoF2 = card ? Number(card.querySelector(".faini2")?.value || 0) : 0;
        const leoF3 = card ? Number(card.querySelector(".faini3")?.value || 0) : 0;
        const leoFainiLipwa = card ? Number(card.querySelector(".fainiLipwa")?.value || 0) : 0;
        const leoMkopoHisa = card ? Number(card.querySelector(".mkopoHisa")?.value || 0) : 0;
        const leoHisaLipwa = card ? Number(card.querySelector(".hisaLipwa")?.value || 0) : 0;
        const leoMkopoJamii = card ? Number(card.querySelector(".mkopoJamii")?.value || 0) : 0;
        const leoJamiiLipwa = card ? Number(card.querySelector(".jamiiLipwa")?.value || 0) : 0;

        rawShares += (mData.hisaAnzia || 0) + leoHisaWiki;
        health += (mData.afya || 0) + leoAfya;
        rawCommunity += (mData.jamii || 0) + leoJamii;

        const memberFinesRaw =
            (mData.faini1 || 0) + (mData.faini2 || 0) + (mData.faini3 || 0) +
            leoF1 + leoF2 + leoF3;
        const memberFinesPaid = (mData.fainiLipwa || 0) + leoFainiLipwa;
        finesPaid += memberFinesPaid;
        fines += memberFinesRaw - memberFinesPaid;

        loanShares += (mData.mkopoHisa || 0) + leoMkopoHisa;
        sharesPaid += (mData.hisaLipwa || 0) + leoHisaLipwa;
        loanCommunity += (mData.mkopoJamii || 0) + leoMkopoJamii;
        communityPaid += (mData.jamiiLipwa || 0) + leoJamiiLipwa;
    });

    const activeShares = (rawShares + sharesPaid) - loanShares;
    const activeCommunity = (rawCommunity + communityPaid) - loanCommunity;

    const sharesBalance = loanShares - sharesPaid;
    const communityBalance = loanCommunity - communityPaid;
    const totalLoans = loanShares + loanCommunity;
    const totalPaid = sharesPaid + communityPaid;
    const totalDebt = sharesBalance + communityBalance;

    const setDash = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = formatNumber(val);
    };

    setDash("totalShares", activeShares);
    setDash("totalHealth", health);
    setDash("totalCommunity", activeCommunity);
    setDash("totalFines", fines);
    setDash("totalFinesPaid", finesPaid);

    setDash("totalLoanShares", loanShares);
    setDash("totalSharesPaid", sharesPaid);
    setDash("totalSharesBalance", sharesBalance);

    setDash("totalLoanCommunity", loanCommunity);
    setDash("totalCommunityPaid", communityPaid);
    setDash("totalCommunityBalance", communityBalance);

    setDash("totalLoans", totalLoans);
    setDash("totalPaidLoans", totalPaid);
    setDash("totalDebt", totalDebt);
}

function savePhoto(event, memberId) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async function (e) {
        if (!membersData[memberId]) membersData[memberId] = {};
        const existing = membersData[memberId];
        const photoData = e.target.result;
        membersData[memberId].photo = photoData;

        const photoEl = document.getElementById(`photo-${memberId}`);
        if (photoEl) photoEl.src = photoData;

        const rawId = String(parseInt(memberId, 10));
        const { error } = await db.from("members").upsert([{
            id: rawId,
            name: existing.name || "",
            phone: existing.phone || "",
            gender: existing.gender || "",
            dob: existing.birthDate || null,
            guardian: existing.mrithi || "",
            photo_url: photoData,
            hisa_anzia: existing.hisaAnzia || 0,
            afya_leo: existing.afya || 0,
            jamii_leo: existing.jamii || 0,
            faini_1: existing.faini1 || 0,
            faini_2: existing.faini2 || 0,
            faini_3: existing.faini3 || 0,
            faini_lipwa_leo: existing.fainiLipwa || 0,
            mkopo_hisa_mpya: existing.mkopoHisa || 0,
            hisa_inayolipwa_leo: existing.hisaLipwa || 0,
            mkopo_jamii_mpya: existing.mkopoJamii || 0,
            jamii_inayolipwa_leo: existing.jamiiLipwa || 0,
            updated_at: new Date().toISOString()
        }]);

        if (error) {
            console.error("Photo Save Error:", error.message);
        }
    };
    reader.readAsDataURL(file);
}

function searchMember() {
    const isAdmin = currentUser && currentUser.role === "admin";
    if (!isAdmin) return;

    const searchInput = document.getElementById("searchMember");
    if (!searchInput) return;

    const search = searchInput.value.toLowerCase();
    document.querySelectorAll(".member-card").forEach(card => {
        const id = card.getAttribute("data-member") ? card.getAttribute("data-member").toLowerCase() : "";
        const nameInput = card.querySelector(".member-name");
        const name = nameInput ? nameInput.value.toLowerCase() : "";

        card.style.display = id.includes(search) || name.includes(search) ? "block" : "none";
    });
}

/* =====================================
   INITIALIZE APP
===================================== */
function initializeApp() {
    createMembersCards();

    document.querySelectorAll(".member-card").forEach(card => {
        calculateMember(card);
    });

    updateDashboard();
    loadKatibaFromSupabase();
    if (currentUser) {
        applyRolePermissions();
    }
}

/* =====================================
   MFUMO WA LOGIN NA UTAMBULISHO (ROLES)
===================================== */
async function handleLogin() {
    const inputUser = document.getElementById("loginUsername").value.trim();
    const inputPass = document.getElementById("loginPassword").value.trim();

    if (!inputUser || !inputPass) {
        alert("Tafadhali ingiza Namba ya simu au Jina na Password!");
        return;
    }

    try {
        const { data, error } = await db.rpc("check_member_login", {
            user_input: inputUser,
            user_pass: inputPass
        });

        if (error || !data || data.length === 0) {
            alert("Mtumiaji au Neno la siri (Password) siyo sahihi!");
            return;
        }

        const user = data[0];

        currentUser = user;
        document.getElementById("loginSection").style.display = "none";
        document.getElementById("appSection").style.display = "block";
        document.getElementById("currentUserInfo").textContent = `Umeingia kama: ${user.name || "Mwanakikundi"} (${user.role === "admin" ? "ADMIN" : "MEMBER"})`;

        await loadMembersFromSupabase();
        applyRolePermissions();

    } catch (err) {
        alert("Hitilafu wakati wa kuingia: " + err.message);
    }
}

function applyRolePermissions() {
    const isAdmin = currentUser && currentUser.role === "admin";
    const searchInput = document.getElementById("searchMember");
    const dashboardSection = document.querySelector(".dashboard-container");
    const addMemberBtn = document.getElementById("addMemberBtn");

    syncKatibaPermissions();

    if (!isAdmin) {
        closeAddMemberModal();
        if (dashboardSection) dashboardSection.style.display = "none";
        if (addMemberBtn) {
            addMemberBtn.style.display = "none";
            addMemberBtn.disabled = true;
        }

        document.querySelectorAll(".controls-container button").forEach(btn => {
            if (btn.id !== "addMemberBtn") btn.style.display = "none";
        });
        document.querySelectorAll(".reset-field-btn, .reset-fines-btn, .reset-loan-btn").forEach(btn => {
            btn.style.display = "none";
            btn.disabled = true;
        });

        if (searchInput) {
            searchInput.value = "";
            searchInput.disabled = true;
            searchInput.placeholder = "Kutafuta kumeruhusiwa kwa Admin pekee";
        }

        const formattedIdWithZeros = String(currentUser.id).padStart(3, "0");
        const rawIdString = String(currentUser.id);

        document.querySelectorAll(".member-card").forEach(card => {
            const cardId = card.getAttribute("data-member");

            if (cardId === formattedIdWithZeros || cardId === rawIdString) {
                card.style.display = "block";
                card.querySelectorAll("input, select, textarea, button").forEach(element => {
                    element.disabled = true;
                });

                calculateMember(card);
            } else {
                card.style.display = "none";
            }
        });
    } else {
        if (dashboardSection) dashboardSection.style.display = "block";
        if (addMemberBtn) {
            addMemberBtn.style.display = "inline-block";
            addMemberBtn.disabled = false;
        }

        if (searchInput) {
            searchInput.disabled = false;
            searchInput.placeholder = "Tafuta Mwanachama...";
        }

        document.querySelectorAll(".member-card").forEach(card => {
            card.style.display = "block";
            card.querySelectorAll("input, select, textarea, button").forEach(element => element.disabled = false);

            calculateMember(card);
        });

        document.querySelectorAll(".reset-field-btn, .reset-fines-btn, .reset-loan-btn").forEach(btn => {
            btn.style.display = "inline-block";
            btn.disabled = false;
        });

        document.querySelectorAll(".controls-container button").forEach(btn => btn.style.display = "inline-block");

        updateDashboard();
    }
}

function handleLogout() {
    currentUser = null;
    closeAddMemberModal();
    syncKatibaPermissions();
    document.getElementById("loginSection").style.display = "block";
    document.getElementById("appSection").style.display = "none";
}

document.addEventListener("DOMContentLoaded", () => {
    const uploadKatibaBtn = document.getElementById("uploadKatibaBtn");
    const deleteKatibaBtn = document.getElementById("deleteKatibaBtn");
    if (uploadKatibaBtn) {
        uploadKatibaBtn.addEventListener("click", handleUploadOrUpdateKatiba);
    }
    if (deleteKatibaBtn) {
        deleteKatibaBtn.addEventListener("click", handleDeleteKatiba);
    }
    syncKatibaPermissions();
});

/* =====================================
   SAVE ALL DATA (FUNGA DATA ZOTE ZA LEO)
===================================== */
async function saveAllData() {
    try {
        const cards = document.querySelectorAll(".member-card");
        const updates = [];

        for (const card of cards) {
            const memberId = card.getAttribute("data-member");
            if (!memberId) continue;

            const existing = membersData[memberId] || {};

            const leoHisa = Number(card.querySelector(".hisaWiki")?.value || 0);
            const leoAfya = Number(card.querySelector(".afya")?.value || 0);
            const leoJamii = Number(card.querySelector(".jamii")?.value || 0);
            const leoF1 = Number(card.querySelector(".faini1")?.value || 0);
            const leoF2 = Number(card.querySelector(".faini2")?.value || 0);
            const leoF3 = Number(card.querySelector(".faini3")?.value || 0);
            const leoFainiLipwa = Number(card.querySelector(".fainiLipwa")?.value || 0);
            const leoMkopoHisa = Number(card.querySelector(".mkopoHisa")?.value || 0);
            const leoHisaLipwa = Number(card.querySelector(".hisaLipwa")?.value || 0);
            const leoMkopoJamii = Number(card.querySelector(".mkopoJamii")?.value || 0);
            const leoJamiiLipwa = Number(card.querySelector(".jamiiLipwa")?.value || 0);

            const hasFinancialInput =
                leoHisa !== 0 || leoAfya !== 0 || leoJamii !== 0 ||
                leoF1 !== 0 || leoF2 !== 0 || leoF3 !== 0 || leoFainiLipwa !== 0 ||
                leoMkopoHisa !== 0 || leoHisaLipwa !== 0 ||
                leoMkopoJamii !== 0 || leoJamiiLipwa !== 0;

            const name = card.querySelector(".member-name")?.value ?? existing.name ?? "";
            const phone = card.querySelector(".member-phone")?.value ?? existing.phone ?? "";
            const gender = card.querySelector(".member-gender")?.value ?? existing.gender ?? "";
            const rawDob = card.querySelector(".member-birthdate")?.value;
            const dob = rawDob ? rawDob : (existing.birthDate || null);
            const guardian = card.querySelector(".member-mrithi")?.value ?? existing.mrithi ?? "";
            const photoUrl = existing.photo || "";

            const hasProfileChange =
                name !== (existing.name || "") ||
                phone !== (existing.phone || "") ||
                gender !== (existing.gender || "") ||
                (dob || "") !== (existing.birthDate || "") ||
                guardian !== (existing.mrithi || "");

            if (!hasFinancialInput && !hasProfileChange) continue;

            const updatedDataLocal = {
                hisaAnzia: (existing.hisaAnzia || 0) + leoHisa,
                afya: (existing.afya || 0) + leoAfya,
                jamii: (existing.jamii || 0) + leoJamii,
                faini1: (existing.faini1 || 0) + leoF1,
                faini2: (existing.faini2 || 0) + leoF2,
                faini3: (existing.faini3 || 0) + leoF3,
                fainiLipwa: (existing.fainiLipwa || 0) + leoFainiLipwa,
                mkopoHisa: (existing.mkopoHisa || 0) + leoMkopoHisa,
                hisaLipwa: (existing.hisaLipwa || 0) + leoHisaLipwa,
                mkopoJamii: (existing.mkopoJamii || 0) + leoMkopoJamii,
                jamiiLipwa: (existing.jamiiLipwa || 0) + leoJamiiLipwa
            };

            updates.push({
                id: parseInt(memberId, 10),
                name,
                phone,
                gender,
                dob,
                guardian,
                photo_url: photoUrl,
                hisa_anzia: updatedDataLocal.hisaAnzia,
                afya_leo: updatedDataLocal.afya,
                jamii_leo: updatedDataLocal.jamii,
                faini_1: updatedDataLocal.faini1,
                faini_2: updatedDataLocal.faini2,
                faini_3: updatedDataLocal.faini3,
                faini_lipwa_leo: updatedDataLocal.fainiLipwa,
                mkopo_hisa_mpya: updatedDataLocal.mkopoHisa,
                hisa_inayolipwa_leo: updatedDataLocal.hisaLipwa,
                mkopo_jamii_mpya: updatedDataLocal.mkopoJamii,
                jamii_inayolipwa_leo: updatedDataLocal.jamiiLipwa,
                updated_at: new Date().toISOString()
            });
        }

        if (updates.length === 0) {
            alert("Hakuna mabadiliko mapya ya kuhifadhi.");
            return;
        }

        const { error } = await db.from("members").upsert(updates);
        if (error) throw error;

        alert(`Imefanikiwa kuokoa data zote za wanakikundi ${updates.length} kwenye Supabase!`);
        await loadMembersFromSupabase();
    } catch (err) {
        alert("Hitilafu wakati wa kuhifadhi data: " + err.message);
    }
}

/* =====================================
   EXPORT EXCEL (EXPORT DATA ZOTE EXCEL)
===================================== */
async function exportExcel() {
    if (typeof ExcelJS === "undefined") {
        alert("Library ya ExcelJS bado haijapakiwa. Tafadhali subiri sekunde chache au urudishe peji upya.");
        return;
    }

    try {
        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet("Wanakikundi Cashflow");

        worksheet.columns = [
            { header: "ID", key: "id", width: 10 },
            { header: "Jina la Mwanachama", key: "name", width: 25 },
            { header: "Namba ya Simu", key: "phone", width: 15 },
            { header: "Jinsia", key: "gender", width: 12 },
            { header: "Hisa Anzia", key: "hisa_anzia", width: 15 },
            { header: "Afya", key: "afya_leo", width: 15 },
            { header: "Jamii", key: "jamii_leo", width: 15 },
            { header: "Faini Iliyolipwa", key: "faini_lipwa", width: 15 },
            { header: "Faini Zilizobaki", key: "faini_total", width: 15 },
            { header: "Mkopo Hisa Mpya", key: "mkopo_hisa", width: 18 },
            { header: "Hisa Iliyolipwa", key: "hisa_lipwa", width: 18 },
            { header: "Mkopo Jamii Mpya", key: "mkopo_jamii", width: 18 },
            { header: "Jamii Iliyolipwa", key: "jamii_lipwa", width: 18 }
        ];

        document.querySelectorAll(".member-card").forEach(card => {
            const memberId = card.getAttribute("data-member");
            const mData = membersData[memberId] || {};
            const fainiLipwa = mData.fainiLipwa || 0;
            const fainiZilizobaki =
                ((mData.faini1 || 0) + (mData.faini2 || 0) + (mData.faini3 || 0)) - fainiLipwa;

            worksheet.addRow({
                id: memberId,
                name: mData.name || "",
                phone: mData.phone || "",
                gender: mData.gender || "",
                hisa_anzia: mData.hisaAnzia || 0,
                afya_leo: mData.afya || 0,
                jamii_leo: mData.jamii || 0,
                faini_lipwa: fainiLipwa,
                faini_total: fainiZilizobaki,
                mkopo_hisa: mData.mkopoHisa || 0,
                hisa_lipwa: mData.hisaLipwa || 0,
                mkopo_jamii: mData.mkopoJamii || 0,
                jamii_lipwa: mData.jamiiLipwa || 0
            });
        });

        const buffer = await workbook.xlsx.writeBuffer();
        const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
        saveAs(blob, `Sauti_Moja_Ripoti_${new Date().toISOString().slice(0, 10)}.xlsx`);

    } catch (err) {
        alert("Hitilafu kwenye ku-export Excel: " + err.message);
    }
}
