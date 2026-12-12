
// ======================================
// WHISPER - MULTI-PAGE JAVASCRIPT
// SUPABASE VERSION
// ======================================


// MOBILE NAVIGATION

const menuToggle = document.getElementById("menuToggle");
const mainNav = document.getElementById("mainNav");

if (menuToggle && mainNav) {
    menuToggle.addEventListener("click", function () {
        mainNav.classList.toggle("show-menu");

        const isOpen = mainNav.classList.contains("show-menu");

        menuToggle.textContent = isOpen ? "✕" : "☰";
        menuToggle.setAttribute("aria-expanded", String(isOpen));
    });
}


// ======================================
// DARK MODE
// ======================================

const themeBtn = document.getElementById("themeBtn");
const savedTheme = localStorage.getItem("whisperTheme");

if (savedTheme === "dark") {
    document.body.classList.add("dark-mode");
}

function updateThemeButton() {
    if (!themeBtn) return;

    themeBtn.textContent =
        document.body.classList.contains("dark-mode")
            ? "Light Mode"
            : "Dark Mode";
}

updateThemeButton();

if (themeBtn) {
    themeBtn.addEventListener("click", function () {
        document.body.classList.toggle("dark-mode");

        const theme = document.body.classList.contains("dark-mode")
            ? "dark"
            : "light";

        localStorage.setItem("whisperTheme", theme);
        updateThemeButton();
    });
}


// ======================================
// CONFESSION PAGE ELEMENTS
// ======================================

const confessionForm = document.getElementById("confessionForm");
const confessionInput = document.getElementById("confessionInput");
const categoryInput = document.getElementById("category");
const confessionsList = document.getElementById("confessionsList");
const characterCount = document.getElementById("characterCount");
const filterButtons = document.querySelectorAll(".filter-btn");
const searchInput = document.getElementById("searchInput");

let confessions = [];
let currentFilter = "All";
let searchTerm = "";


// ======================================
// CHARACTER COUNTER
// ======================================

if (confessionInput && characterCount) {
    confessionInput.addEventListener("input", function () {
        characterCount.textContent =
            confessionInput.value.length + " / 1000";
    });
}


// ======================================
// LOAD PUBLIC CONFESSIONS
// ======================================

async function loadConfessions() {

    if (!confessionsList) return;

    confessionsList.textContent = "Loading confessions...";

    const { data, error } = await supabaseClient
        .from("confessions")
        .select("id, content, category, created_at")
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Error loading confessions:", error.message);
        confessionsList.textContent =
            "Unable to load confessions. Please try again.";
        return;
    }

    // Convert database records into the format
    // used by our website.

    confessions = data.map(function (item) {
        return {
            id: item.id,
            text: item.content,
            category: item.category,
            likes: 0,
            date: item.created_at
        };
    });

    displayConfessions();
}


// ======================================
// GENERATE PRIVATE DELETION KEY
// ======================================

function generateDeletionKey() {

    const randomBytes = new Uint8Array(32);

    crypto.getRandomValues(randomBytes);

    return Array.from(randomBytes)
        .map(byte => byte.toString(16).padStart(2, "0"))
        .join("");
}


async function hashDeletionKey(key) {

    const encoded = new TextEncoder().encode(key);

    const hashBuffer = await crypto.subtle.digest(
        "SHA-256",
        encoded
    );

    return Array.from(new Uint8Array(hashBuffer))
        .map(byte => byte.toString(16).padStart(2, "0"))
        .join("");
}


// ======================================
// POST CONFESSION TO SUPABASE
// ======================================

if (confessionForm) {

    confessionForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const text = confessionInput.value.trim();
        const category = categoryInput.value;

        if (!text || !category) {
            alert("Please complete all fields.");
            return;
        }

        if (text.length > 1000) {
            alert("Your confession cannot exceed 1000 characters.");
            return;
        }

        const submitButton = confessionForm.querySelector(
            'button[type="submit"]'
        );

        if (submitButton) {
            submitButton.disabled = true;
            submitButton.textContent = "Posting...";
        }

        try {

            // Create a private deletion key.

            const deletionKey = generateDeletionKey();

            const tokenHash = await hashDeletionKey(deletionKey);

            // Send confession to Supabase.

            const { data, error } = await supabaseClient.rpc(
                "create_confession",
                {
                    p_content: text,
                    p_category: category,
                    p_token_hash: tokenHash
                }
            );

            if (error) {
                throw error;
            }

            // Keep the private key on this browser
            // for the future deletion feature.

            localStorage.setItem(
                "whisperDeleteKey_" + data,
                deletionKey
            );

            confessionForm.reset();

            if (characterCount) {
                characterCount.textContent = "0 / 1000";
            }

            await loadConfessions();

            alert(
                "Your confession has been posted publicly!\n\n" +
                "Your private deletion key is:\n\n" +
                deletionKey +
                "\n\nKeep this key safe. Anyone with it can delete your post."
            );

        } catch (error) {

            console.error("Posting error:", error);

            alert("Unable to post your confession: " + error.message);

        } finally {

            if (submitButton) {
                submitButton.disabled = false;
                submitButton.textContent = "Post Confession";
            }

        }

    });

}


// ======================================
// DISPLAY CONFESSIONS
// ======================================

function displayConfessions() {

    if (!confessionsList) return;

    confessionsList.replaceChildren();

    const filtered = confessions.filter(function (item) {

        const matchesCategory =
            currentFilter === "All" ||
            item.category === currentFilter;

        const matchesSearch =
            item.text.toLowerCase().includes(searchTerm) ||
            item.category.toLowerCase().includes(searchTerm);

        return matchesCategory && matchesSearch;

    });


    if (filtered.length === 0) {

        const message = document.createElement("p");

        message.className = "empty-message";

        message.textContent =
            "No confessions here yet. Be the first to share.";

        confessionsList.appendChild(message);

        return;
    }


    filtered.forEach(function (item) {

        const card = document.createElement("article");
        card.className = "confession-card";

        const top = document.createElement("div");
        top.className = "card-top";

        const category = document.createElement("span");
        category.className = "category-tag";
        category.textContent = item.category;

        const date = document.createElement("span");
        date.className = "post-date";

        const parsedDate = new Date(item.date);

        date.textContent = Number.isNaN(parsedDate.getTime())
            ? "Recently"
            : parsedDate.toLocaleDateString();

        top.append(category, date);

        const paragraph = document.createElement("p");
        paragraph.className = "confession-text";
        paragraph.textContent = item.text;

        const actions = document.createElement("div");
        actions.className = "card-actions";

        const likeBtn = document.createElement("button");
        likeBtn.className = "like-btn";
        likeBtn.textContent = "🤍 0 Likes";
        likeBtn.disabled = true;
        likeBtn.title = "Public likes are coming soon";

        actions.appendChild(likeBtn);

        card.append(top, paragraph, actions);

        confessionsList.appendChild(card);

    });

}


// ======================================
// FILTER CONFESSIONS
// ======================================

filterButtons.forEach(function (button) {

    button.addEventListener("click", function () {

        currentFilter = button.dataset.category;

        filterButtons.forEach(function (btn) {
            btn.classList.remove("active");
        });

        button.classList.add("active");

        displayConfessions();

    });

});


// ======================================
// SEARCH CONFESSIONS
// ======================================

if (searchInput) {

    searchInput.addEventListener("input", function () {

        searchTerm = searchInput.value.trim().toLowerCase();

        displayConfessions();

    });

}


// ======================================
// INITIALIZE CONFESSION PAGE
// ======================================

if (confessionsList) {
    loadConfessions();
}
