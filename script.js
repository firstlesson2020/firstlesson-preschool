document.addEventListener("DOMContentLoaded", function () {

    /* ── HIGHLIGHTS DATA ─────────────────────────────────────
       To replace images/captions in the future, just edit this
       array — the cards are built automatically from it.
    ──────────────────────────────────────────────────────── */
    const highlights = [
        { img: "higlights-page/slide1.jpg", caption: "Creative Art Day", label: "🎨 Arts & Crafts" },
        { img: "higlights-page/slide2.jpg", caption: "Teacher's Story Time", label: "📖 Story Time" },
        { img: "higlights-page/slide3.jpg", caption: "Fun on Sports Day", label: "⚽ Sports Day" },
        { img: "higlights-page/slide1.jpg", caption: "Science Explorers", label: "🔬 STEM Fun" },
        { img: "higlights-page/slide2.jpg", caption: "Year-End Concert", label: "🎵 Performance" }
    ];

    function renderHighlights() {
        const grid = document.getElementById("highlightsGrid");
        if (!grid) return;

        grid.innerHTML = highlights.map((item, i) => `
            <div class="hl-card" style="animation-delay: ${i * 0.1}s">
                <div class="hl-img-wrap">
                    <img src="${item.img}" alt="${item.caption}" class="hl-img" loading="lazy" />
                    <span class="hl-label">${item.label}</span>
                </div>
                <p class="hl-caption">${item.caption}</p>
            </div>
        `).join("");
    }

    renderHighlights();

    const heroTrack = document.querySelector(".hero-track");
    const slides = document.querySelectorAll(".slide");
    const dots = document.querySelectorAll(".dot");
    const watchBtns = document.querySelectorAll(".watch-btn"); // all 3 buttons
    const heroSection = document.getElementById("heroSection");
    const playerSection = document.getElementById("playerSection");
    const homeBtn = document.getElementById("homeBtn");
    const mainVideo = document.getElementById("mainVideo");
    const videoTitle = document.getElementById("videoTitle");
    const nextItems = document.querySelectorAll(".next-item");

    let currentSlide = 0;
    const slideInterval = 5000;

    const videos = [
        { src: "video1.mp4", title: "Women of First Lesson" },
        { src: "video2.mp4", title: "For Teachers" },
        { src: "video3.mp4", title: "For Students" }
    ];

    /* HERO CAROUSEL */
    function showSlide(index) {
        if (!heroTrack || !slides.length) return;

        slides.forEach(s => s.classList.remove("active"));
        dots.forEach(d => d.classList.remove("active"));

        slides[index].classList.add("active");
        dots[index].classList.add("active");

        // Calculate translation to center the active slide
        // Each slide is 80vw + 40px (20px margin on each side)
        // We need to shift the track so that the active slide is in the center
        // The track starts at 0, so the first slide (index 0) needs to be centered.
        // Centering offset = (100vw - 80vw) / 2 = 10vw
        // But since we have a 20px margin on the left of the first slide, we adjust.

        const slideWidth = slides[0].offsetWidth;
        const margin = 15; // Matches CSS margin: 0 15px
        const totalSlideSlot = slideWidth + (margin * 2);

        // Offset to perfectly center the active slide
        const containerWidth = document.querySelector(".hero").offsetWidth;
        const centerOffset = (containerWidth - slideWidth) / 2 - margin;

        const translateX = centerOffset - (index * totalSlideSlot);
        heroTrack.style.transform = `translateX(${translateX}px)`;

        currentSlide = index;
    }

    showSlide(0);

    setInterval(() => {
        currentSlide = (currentSlide + 1) % slides.length;
        showSlide(currentSlide);
    }, 5000);

    dots.forEach(dot => {
        dot.addEventListener("click", function () {
            showSlide(parseInt(this.dataset.index));
        });
    });

    /* WATCH NOW — all buttons wired up */
    watchBtns.forEach(btn => {
        btn.addEventListener("click", function () {
            const index = parseInt(this.dataset.index);
            openPlayer(index);
        });
    });

    function openPlayer(index) {
        // heroSection.style.display = "none"; // Keep hero in DOM but covered
        playerSection.classList.add("active");
        document.body.style.overflow = "hidden"; // Lock scroll

        mainVideo.src = videos[index].src;
        videoTitle.innerText = videos[index].title;

        mainVideo.play();
    }

    /* CHANGE VIDEO (Watch Next sidebar) */
    nextItems.forEach(item => {
        item.addEventListener("click", function () {
            const index = parseInt(this.dataset.index);
            mainVideo.src = videos[index].src;
            videoTitle.innerText = videos[index].title;
            mainVideo.play();
        });
    });

    /* HOME BUTTON */
    homeBtn.addEventListener("click", function (e) {
        e.preventDefault();

        playerSection.classList.remove("active");
        // heroSection.style.display = "block"; 
        document.body.style.overflow = "auto"; // Unlock scroll

        mainVideo.pause();
        mainVideo.currentTime = 0;
    });

    /* ── ENQUIRY FORM SUBMISSION ────────────────────────────── */
    const enquiryForm = document.getElementById("enquiryForm");
    const formSuccess = document.getElementById("formSuccess");
    const userName = document.getElementById("userName");
    const userPhone = document.getElementById("userPhone");
    const nameError = document.getElementById("nameError");
    const phoneError = document.getElementById("phoneError");

    if (userName) {
        userName.addEventListener("input", function () {
            // Remove numbers and special characters
            this.value = this.value.replace(/[^A-Za-z\s]/g, '');

            if (this.value.length > 0 && this.value.trim().length < 2) {
                nameError.innerText = "Name must be at least 2 letters.";
            } else {
                nameError.innerText = "";
            }
        });
    }

    if (userPhone) {
        userPhone.addEventListener("input", function () {
            // Remove any non-numeric characters
            this.value = this.value.replace(/\D/g, '');

            // Limit to 10 digits
            if (this.value.length > 10) {
                this.value = this.value.slice(0, 10);
            }

            // Real-time error feedback
            if (this.value.length > 0 && this.value.length < 10) {
                phoneError.innerText = "Please enter exactly 10 digits.";
            } else {
                phoneError.innerText = "";
            }
        });
    }

    if (enquiryForm) {
        // This relative path works because CloudFront is set up to route /api/* to API Gateway
        const API_URL = "/api/submit";

        enquiryForm.addEventListener("submit", async function (e) {
            e.preventDefault(); // Stop page reload

            let hasError = false;

            // Name validation: No numbers allowed, min 2 chars
            const nameVal = userName.value.trim();
            const nameRegex = /^[A-Za-z\s.'-]+$/;
            if (nameVal.length < 2) {
                nameError.innerText = "Please enter your full name (min 2 letters).";
                hasError = true;
            } else if (!nameRegex.test(nameVal)) {
                nameError.innerText = "Names should not contain numbers or special characters.";
                hasError = true;
            } else {
                nameError.innerText = "";
            }

            // Phone validation check: exactly 10 digits
            const phoneVal = userPhone.value.replace(/\D/g, '');
            if (phoneVal.length !== 10) {
                phoneError.innerText = "Please enter a valid 10-digit phone number.";
                hasError = true;
            } else {
                phoneError.innerText = "";
            }

            if (hasError) {
                // Focus the first field with an error
                if (nameError.innerText) userName.focus();
                else if (phoneError.innerText) userPhone.focus();
                return;
            }

            // Show loading state
            const submitBtn = enquiryForm.querySelector(".enquiry-submit-btn");
            const originalText = submitBtn.innerText;
            submitBtn.innerText = "Sending...";
            submitBtn.disabled = true;

            const enquiryNote = document.getElementById("userNote")?.value || "";

            try {
                const isLocal = window.location.protocol === "file:" || window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";

                if (isLocal) {
                    console.warn("Local testing: Simulating form submission...");
                    await new Promise(resolve => setTimeout(resolve, 1200));
                } else {
                    const response = await fetch(API_URL, {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                            name: nameVal,
                            phone: phoneVal,
                            note: enquiryNote
                        })
                    });

                    if (!response.ok) {
                        throw new Error(`Failed to submit enquiry: ${response.status}`);
                    }
                }

                // Hide form, show success
                enquiryForm.style.display = "none";
                formSuccess.style.display = "block";

                // Scroll to success message
                formSuccess.scrollIntoView({ behavior: 'smooth', block: 'center' });
            } catch (error) {
                console.error("Submission error:", error);
                alert("Sorry, there was an error sending your enquiry. Please try again later or call us directly.");
                submitBtn.innerText = originalText;
                submitBtn.disabled = false;
            }
        });
    }

    /* ── BACK TO TOP ────────────────────────────────────────── */
    const backToTop = document.getElementById("backToTop");
    if (backToTop) {
        window.addEventListener("scroll", function () {
            if (window.scrollY > 500) {
                backToTop.classList.add("visible");
            } else {
                backToTop.classList.remove("visible");
            }
        });

        backToTop.addEventListener("click", function (e) {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: "smooth" });
        });
    }

    // ── REVIEWS DATA ─────────────────────────────────────────
});