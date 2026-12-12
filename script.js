
// ======================================
// WHISPER - COMPLETE JAVASCRIPT
// SUPABASE + CONFESSIONS + COMMENTS + LIKES
// ======================================


// ======================================
// SUPABASE CONNECTION CHECK
// ======================================

if (typeof supabaseClient === "undefined") {
    console.error("Supabase client is missing!");
}


// ======================================
// VISITOR ID
// ======================================

let visitorId = localStorage.getItem("whisperVisitorId");

if (!visitorId) {
    visitorId = crypto.randomUUID();
    localStorage.setItem("whisperVisitorId", visitorId);
}


// ======================================
// MOBILE NAVIGATION
// ======================================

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

        const theme =
            document.body.classList.contains("dark-mode")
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
// LOAD CONFESSIONS, COMMENTS AND LIKES
// ======================================

async function loadConfessions() {

    if (!confessionsList) return;

    if (typeof supabaseClient === "undefined") {
        confessionsList.textContent = "Database connection is unavailable.";
        return;
    }

    confessionsList.textContent = "Loading confessions...";

    try {

        // LOAD CONFESSIONS

        const { data, error } = await supabaseClient
            .from("confessions")
            .select("id, content, category, created_at")
            .order("created_at", { ascending: false });

        if (error) throw error;


        // CONVERT DATABASE RECORDS

        confessions = data.map(function (item) {

            return {
                id: item.id,
                text: item.content,
                category: item.category,
                likes: 0,
                liked: false,
                date: item.created_at,
                comments: []
            };

        });


        const confessionIds = confessions.map(item => item.id);


        // LOAD COMMENTS AND LIKES

        if (confessionIds.length > 0) {

            // LOAD COMMENTS

            const { data: commentsData, error: commentsError } =
                await supabaseClient
                    .from("comments")
                    .select("id, confession_id, comment_text, created_at")
                    .in("confession_id", confessionIds)
                    .order("created_at", { ascending: true });

            if (commentsError) {

                console.error("Comments loading error:", commentsError.message);

            } else {

                confessions.forEach(function (item) {

                    item.comments = commentsData.filter(function (comment) {
                        return comment.confession_id === item.id;
                    });

                });

            }


            // LOAD LIKES

            const { data: likesData, error: likesError } =
                await supabaseClient
                    .from("likes")
                    .select("confession_id, visitor_id")
                    .in("confession_id", confessionIds);

            if (likesError) {

                console.error("Likes loading error:", likesError.message);

            } else {

                confessions.forEach(function (item) {

                    const postLikes = likesData.filter(function (like) {
                        return like.confession_id === item.id;
                    });

                    item.likes = postLikes.length;

                    item.liked = postLikes.some(function (like) {
                        return like.visitor_id === visitorId;
                    });

                });

            }

        }


        displayConfessions();

    } catch (error) {

        console.error("Loading error:", error);

        confessionsList.textContent =
            "Unable to load confessions. Please check your internet connection and try again.";

    }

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


// ======================================
// HASH DELETION KEY
// ======================================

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
// POST CONFESSION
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

        if (typeof supabaseClient === "undefined") {
            alert("Database connection is unavailable.");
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

            // GENERATE PRIVATE DELETION KEY

            const deletionKey = generateDeletionKey();

            const tokenHash = await hashDeletionKey(deletionKey);


            // SEND CONFESSION TO SUPABASE

            const { data, error } = await supabaseClient.rpc(
                "create_confession",
                {
                    p_content: text,
                    p_category: category,
                    p_token_hash: tokenHash
                }
            );

            if (error) throw error;


            // SAVE PRIVATE KEY IN THIS BROWSER

            localStorage.setItem(
                "whisperDeleteKey_" + data,
                deletionKey
            );


            // RESET FORM

            confessionForm.reset();

            if (characterCount) {
                characterCount.textContent = "0 / 1000";
            }


            // RELOAD CONFESSIONS

            await loadConfessions();

            alert(
                "Your confession has been posted successfully!\n\n" +
                "Your private deletion key is:\n\n" +
                deletionKey +
                "\n\nKeep this key safe."
            );

        } catch (error) {

            console.error("Posting error:", error);

            alert(
                "Unable to post your confession.\n\nError: " +
                error.message
            );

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


    // FILTER CONFESSIONS

    const filtered = confessions.filter(function (item) {

        const matchesCategory =
            currentFilter === "All" ||
            item.category === currentFilter;

        const matchesSearch =
            item.text.toLowerCase().includes(searchTerm) ||
            item.category.toLowerCase().includes(searchTerm);

        return matchesCategory && matchesSearch;

    });


    // EMPTY MESSAGE

    if (filtered.length === 0) {

        const message = document.createElement("p");

        message.className = "empty-message";

        message.textContent =
            "No confessions here yet. Be the first to share.";

        confessionsList.appendChild(message);

        return;

    }


    // CREATE CONFESSION CARDS

    filtered.forEach(function (item) {

        const card = document.createElement("article");

        card.className = "confession-card";


        // CARD TOP

        const top = document.createElement("div");

        top.className = "card-top";

        const category = document.createElement("span");

        category.className = "category-tag";

        category.textContent = item.category;

        const date = document.createElement("span");

        date.className = "post-date";

        const parsedDate = new Date(item.date);

        date.textContent =
            Number.isNaN(parsedDate.getTime())
                ? "Recently"
                : parsedDate.toLocaleDateString();

        top.append(category, date);


        // CONFESSION TEXT

        const paragraph = document.createElement("p");

        paragraph.className = "confession-text";

        paragraph.textContent = item.text;


        // CARD ACTIONS

        const actions = document.createElement("div");

        actions.className = "card-actions";


        // ======================================
        // LIKE BUTTON
        // ======================================

        const likeBtn = document.createElement("button");

        likeBtn.className = "like-btn";

        function updateLikeButton() {

            likeBtn.textContent = item.liked
                ? `❤️ ${item.likes} Likes`
                : `🤍 ${item.likes} Likes`;

            likeBtn.setAttribute(
                "aria-pressed",
                String(item.liked)
            );

        }

        updateLikeButton();


        // LIKE OR UNLIKE

        likeBtn.addEventListener("click", async function () {

            likeBtn.disabled = true;

            try {

                if (item.liked) {

                    // REMOVE LIKE

                    const { error } = await supabaseClient
                        .from("likes")
                        .delete()
                        .eq("confession_id", item.id)
                        .eq("visitor_id", visitorId);

                    if (error) throw error;

                    item.liked = false;

                    item.likes = Math.max(0, item.likes - 1);

                } else {

                    // ADD LIKE

                    const { error } = await supabaseClient
                        .from("likes")
                        .insert({
                            confession_id: item.id,
                            visitor_id: visitorId
                        });

                    if (error) throw error;

                    item.liked = true;

                    item.likes++;

                }

                updateLikeButton();

            } catch (error) {

                console.error("Like error:", error);

                alert("Unable to update like: " + error.message);

            } finally {

                likeBtn.disabled = false;

            }

        });

        actions.appendChild(likeBtn);


        // ======================================
        // COMMENTS SECTION
        // ======================================

        const commentsSection = document.createElement("div");

        commentsSection.className = "comments-section";

        const commentsHeading = document.createElement("h3");

        commentsHeading.textContent =
            `Comments (${item.comments.length})`;

        const commentsList = document.createElement("div");

        commentsList.className = "comments-list";


        // DISPLAY COMMENTS

        if (item.comments.length === 0) {

            const emptyComments = document.createElement("p");

            emptyComments.className = "no-comments";

            emptyComments.textContent =
                "No comments yet. Be the first!";

            commentsList.appendChild(emptyComments);

        } else {

            item.comments.forEach(function (comment) {

                const commentBox = document.createElement("div");

                commentBox.className = "comment-item";

                const author = document.createElement("strong");

                author.textContent = "Anonymous";

                const commentText = document.createElement("p");

                commentText.textContent = comment.comment_text;

                const commentDate = document.createElement("small");

                const parsedCommentDate = new Date(comment.created_at);

                commentDate.textContent =
                    Number.isNaN(parsedCommentDate.getTime())
                        ? "Recently"
                        : parsedCommentDate.toLocaleString();

                commentBox.append(
                    author,
                    commentText,
                    commentDate
                );

                commentsList.appendChild(commentBox);

            });

        }


        // ======================================
        // COMMENT FORM
        // ======================================

        const commentForm = document.createElement("form");

        commentForm.className = "comment-form";

        const commentInput = document.createElement("textarea");

        commentInput.className = "comment-input";

        commentInput.placeholder = "Share your thoughts...";

        commentInput.maxLength = 1000;

        commentInput.rows = 3;

        commentInput.required = true;

        const commentButton = document.createElement("button");

        commentButton.type = "submit";

        commentButton.className = "comment-submit";

        commentButton.textContent = "Post Comment";

        commentForm.append(
            commentInput,
            commentButton
        );


        // ======================================
        // SAVE COMMENT TO SUPABASE
        // ======================================

        commentForm.addEventListener("submit", async function (event) {

            event.preventDefault();

            const commentText = commentInput.value.trim();

            if (!commentText) {
                alert("Please write a comment first.");
                return;
            }

            if (commentText.length > 1000) {
                alert("Your comment cannot exceed 1000 characters.");
                return;
            }

            commentButton.disabled = true;

            commentButton.textContent = "Posting...";

            try {

                const { error } = await supabaseClient
                    .from("comments")
                    .insert({
                        confession_id: item.id,
                        comment_text: commentText
                    });

                if (error) throw error;

                commentForm.reset();

                await loadConfessions();

            } catch (error) {

                console.error("Comment error:", error);

                alert("Unable to post comment: " + error.message);

                commentButton.disabled = false;

                commentButton.textContent = "Post Comment";

            }

        });


        commentsSection.append(
            commentsHeading,
            commentsList,
            commentForm
        );


        // ADD EVERYTHING TO THE CARD

        card.append(
            top,
            paragraph,
            actions,
            commentsSection
        );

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
