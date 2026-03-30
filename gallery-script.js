document.addEventListener("DOMContentLoaded", function () {
    let galleryItems = [];

    async function loadGalleryData() {
        try {
            // Fetch from the live API endpoint
            const response = await fetch('/api/gallery');
            if (!response.ok) throw new Error('Failed to load gallery data');
            galleryItems = await response.json();
            renderGallery();
        } catch (error) {
            console.error('Error loading gallery data:', error);
            grid.innerHTML = `<div class="empty-gallery">Error loading gallery. Please try again later.</div>`;
        }
    }

    const grid = document.getElementById("galleryGrid");
    const filterBtns = document.querySelectorAll(".filter-btn");
    const galleryTitle = document.getElementById("galleryTitle");
    const gallerySubtitle = document.getElementById("gallerySubtitle");

    const categoryInfo = {
        all: { title: "All Moments", sub: "A collection of our most cherished memories and milestones." },
        photos: { title: "Photo Gallery", sub: "Candid snapshots of everyday life at First Lesson." },
        activities: { title: "Our Activities", sub: "Exploring creativity and learning through fun-filled activities." },
        achievements: { title: "Achievements", sub: "Celebrating the hard work and successes of our brilliant students." }
    };

    // --- LIGHTBOX MODAL LOGIC ---
    const modal = document.createElement("div");
    modal.className = "gallery-modal";
    modal.innerHTML = `
        <div class="modal-content">
            <button class="modal-close">&times;</button>
            <div id="modalMediaContainer"></div>
        </div>
    `;
    document.body.appendChild(modal);

    const modalMediaContainer = document.getElementById("modalMediaContainer");
    const modalClose = modal.querySelector(".modal-close");

    function openModal(item) {
        modalMediaContainer.innerHTML = "";
        const isVideo = /\.(mp4|webm|ogg)$/i.test(item.img);

        if (isVideo) {
            const video = document.createElement("video");
            video.src = item.img;
            video.className = "modal-media";
            video.controls = true;
            video.autoplay = true;
            modalMediaContainer.appendChild(video);
        } else {
            const img = document.createElement("img");
            img.src = item.img;
            img.className = "modal-media";
            modalMediaContainer.appendChild(img);
        }

        modal.classList.add("active");
        document.body.style.overflow = "hidden"; // Prevent scrolling
    }

    function closeModal() {
        modal.classList.remove("active");
        document.body.style.overflow = "";
        modalMediaContainer.innerHTML = ""; // Stop video playback
    }

    modalClose.addEventListener("click", closeModal);
    modal.addEventListener("click", (e) => {
        if (e.target === modal) closeModal();
    });

    function renderGallery(filter = "all") {
        grid.innerHTML = "";

        const filteredItems = filter === "all"
            ? galleryItems
            : galleryItems.filter(item => item.category === filter);

        if (filteredItems.length === 0) {
            grid.innerHTML = `<div class="empty-gallery">No items found in this category yet.</div>`;
            return;
        }

        filteredItems.forEach((item, index) => {
            const card = document.createElement("div");
            card.className = "gallery-item";
            card.style.animationDelay = `${index * 0.05}s`;
            card.style.cursor = "pointer";
            card.onclick = () => openModal(item);

            const isVideo = /\.(mp4|webm|ogg)$/i.test(item.img);

            const container = document.createElement("div");
            container.className = "img-container";

            const categorySpan = document.createElement("span");
            categorySpan.className = "item-category";
            categorySpan.textContent = item.category;

            if (isVideo) {
                const video = document.createElement("video");
                video.className = "gallery-img";
                video.muted = true;
                video.playsInline = true;
                video.preload = "metadata";

                const handleMediaLoad = () => {
                    video.classList.add("show");
                    container.classList.add("loaded");
                };

                video.onloadeddata = handleMediaLoad;
                video.src = item.img;

                if (video.readyState >= 2) {
                    handleMediaLoad();
                }

                // Fallback: If browser aggressively blocks metadata load, show it after 1.5s anyway
                setTimeout(handleMediaLoad, 1500);

                const videoIndicator = document.createElement("div");
                videoIndicator.className = "video-indicator";

                container.appendChild(video);
                container.appendChild(videoIndicator);
            } else {
                const img = document.createElement("img");
                img.alt = item.title;
                img.className = "gallery-img";
                img.loading = "lazy";

                const handleMediaLoad = () => {
                    img.classList.add("show");
                    container.classList.add("loaded");
                };

                img.onload = handleMediaLoad;
                img.src = item.img;

                if (img.complete) {
                    handleMediaLoad();
                }

                container.appendChild(img);
            }

            container.appendChild(categorySpan);
            card.appendChild(container);
            grid.appendChild(card);
        });

        // Update titles
        galleryTitle.textContent = categoryInfo[filter].title;
        gallerySubtitle.textContent = categoryInfo[filter].sub;
    }

    // Filter Button Logic
    filterBtns.forEach(btn => {
        btn.addEventListener("click", function () {
            // UI Toggle
            filterBtns.forEach(b => b.classList.remove("active"));
            this.classList.add("active");

            // Render
            const filterValue = this.getAttribute("data-filter");
            renderGallery(filterValue);
        });
    });

    // Initial Load
    loadGalleryData();
});
