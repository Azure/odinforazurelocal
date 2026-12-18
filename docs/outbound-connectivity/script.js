// Smooth scroll and active navigation highlighting
document.addEventListener('DOMContentLoaded', function() {
    // Initialize and track page view for analytics
    if (typeof initializeAnalytics === 'function') {
        initializeAnalytics();
    }
    if (typeof trackPageView === 'function') {
        trackPageView();
    }

    const navLinks = document.querySelectorAll('.nav-links a');
    const sections = document.querySelectorAll('.section');

    // Update active nav link on scroll
    function updateActiveNav() {
        let current = '';

        sections.forEach(section => {
            const sectionTop = section.offsetTop;

            if (window.scrollY >= sectionTop - 100) {
                current = section.getAttribute('id');
            }
        });

        navLinks.forEach(link => {
            link.classList.remove('active');
            if (link.getAttribute('href') === '#' + current) {
                link.classList.add('active');
            }
        });
    }

    // Smooth scroll for nav links
    navLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();

            const targetId = this.getAttribute('href');
            const targetSection = document.querySelector(targetId);

            if (targetSection) {
                targetSection.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }

            // Update active class
            navLinks.forEach(l => l.classList.remove('active'));
            this.classList.add('active');
        });
    });

    // Listen for scroll events
    window.addEventListener('scroll', updateActiveNav);

    // Initial call
    updateActiveNav();

    // Image error handling - show fallback message
    document.querySelectorAll('.diagram').forEach(img => {
        img.addEventListener('error', function() {
            this.style.display = 'none';
            const fallback = this.nextElementSibling;
            if (fallback && fallback.classList.contains('diagram-fallback')) {
                fallback.style.display = 'block';
            }
        });
    });

    // Add copy functionality to code blocks
    document.querySelectorAll('.code-block').forEach(block => {
        const copyBtn = document.createElement('button');
        copyBtn.className = 'copy-btn';
        copyBtn.innerHTML = '📋 Copy';
        block.appendChild(copyBtn);

        copyBtn.addEventListener('click', async () => {
            const code = block.querySelector('code');
            if (code) {
                try {
                    await navigator.clipboard.writeText(code.textContent);
                    copyBtn.innerHTML = '✓ Copied!';
                    setTimeout(() => {
                        copyBtn.innerHTML = '📋 Copy';
                    }, 2000);
                } catch (err) {
                    console.error('Failed to copy:', err);
                }
            }
        });
    });

    // Add table of contents highlight animation
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
            }
        });
    }, {
        threshold: 0.1
    });

    sections.forEach(section => {
        observer.observe(section);
    });

    // Mobile menu toggle
    const sidebar = document.querySelector('.sidebar');
    const menuToggle = document.createElement('button');
    menuToggle.className = 'menu-toggle';
    menuToggle.setAttribute('aria-label', 'Toggle guide navigation');
    menuToggle.innerHTML = '☰';
    menuToggle.style.cssText = `
        display: none;
        position: fixed;
        left: 10px;
        z-index: 200;
        background: var(--accent-blue);
        color: var(--dark-text-primary);
        border: none;
        padding: 10px 15px;
        border-radius: 4px;
        cursor: pointer;
        font-size: 1.2rem;
    `;
    document.body.appendChild(menuToggle);

    // Show/hide mobile menu toggle based on screen size
    function handleResize() {
        if (window.innerWidth <= 768) {
            menuToggle.style.display = 'block';
            sidebar.style.display = 'none';
        } else {
            menuToggle.style.display = 'none';
            sidebar.style.display = 'block';
        }
    }

    menuToggle.addEventListener('click', () => {
        if (sidebar.style.display === 'none') {
            sidebar.style.display = 'block';
            menuToggle.innerHTML = '✕';
        } else {
            sidebar.style.display = 'none';
            menuToggle.innerHTML = '☰';
        }
    });

    // Close mobile menu when clicking a link
    navLinks.forEach(link => {
        link.addEventListener('click', () => {
            if (window.innerWidth <= 768) {
                sidebar.style.display = 'none';
                menuToggle.innerHTML = '☰';
            }
        });
    });

    window.addEventListener('resize', handleResize);
    handleResize();

    console.log('Azure Local Connectivity Guide loaded successfully');

    // ============================================
    // Image Modal/Lightbox functionality
    // ============================================

    // Create the modal element
    const modal = document.createElement('dialog');
    modal.className = 'image-modal';
    modal.id = 'imageModal';
    modal.setAttribute('aria-labelledby', 'diagram-title');
    modal.setAttribute('aria-modal', 'true');
    modal.innerHTML = `
        <div class="modal-content" style="position: relative; width: 90vw; height: 90vh; display: flex; flex-direction: column; align-items: center; justify-content: center;">
            <button class="modal-close" aria-label="Close diagram" title="Close" style="position: absolute; top: 10px; right: 10px; width: 44px; height: 44px; border-radius: 50%; border: 1px solid rgba(255,255,255,0.2); background: rgba(255,255,255,0.1); color: white; cursor: pointer; font-size: 1.5rem; z-index: 10;">&times;</button>
            <div class="modal-image-wrapper" style="width: 85vw; height: 70vh; display: flex; align-items: center; justify-content: center; border-radius: 12px; box-shadow: 0 20px 60px rgba(0,0,0,0.5); background: #1a1a2e; overflow: hidden;"></div>
            <p class="modal-title" id="diagram-title" style="color: #a1a1aa; font-size: 0.9rem; margin-top: 12px;"></p>
            <div class="modal-actions" style="display: flex; gap: 16px; margin-top: 20px;">
                <button class="modal-btn download" style="padding: 12px 24px; border-radius: 10px; border: none; background: linear-gradient(135deg, #10b981, #059669); color: white; cursor: pointer; font-size: 0.95rem; font-weight: 500;">
                    ⬇ Download SVG
                </button>
                <button class="modal-btn close-btn" style="padding: 12px 24px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.2); background: rgba(255,255,255,0.1); color: white; cursor: pointer; font-size: 0.95rem; font-weight: 500;">
                    ✕ Close
                </button>
            </div>
        </div>
    `;
    document.body.appendChild(modal);

    const modalImageWrapper = modal.querySelector('.modal-image-wrapper');
    const modalTitle = modal.querySelector('.modal-title');
    const modalClose = modal.querySelector('.modal-close');
    const modalCloseBtn = modal.querySelector('.close-btn');
    const modalDownload = modal.querySelector('.modal-btn.download');

    let currentImageSrc = '';
    let modalOpener;

    // Simple URL validation to prevent loading unsafe protocols
    function isSafeImageSrc(src) {
        if (!src || typeof src !== 'string') return false;
        const trimmed = src.trim();
        // Explicitly block data: URIs to avoid SVG/XSS vectors
        if (/^data:/i.test(trimmed)) {
            return false;
        }
        // Allow common relative URL patterns
        if (
            trimmed.startsWith('/') ||
            trimmed.startsWith('./') ||
            trimmed.startsWith('../') ||
            !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)
        ) {
            return true;
        }
        // For absolute URLs, only allow http and https
        try {
            const url = new URL(trimmed, window.location.origin);
            const protocol = url.protocol.toLowerCase();
            return protocol === 'http:' || protocol === 'https:';
        } catch (e) {
            return false;
        }
    }

    // Close modal function
    function closeModal() {
        modal.close();
        modalImageWrapper.innerHTML = '';
        modalOpener.focus({ preventScroll: true });
    }

    // Open modal function
    function openModal(imgSrc, imgAlt, opener) {
        if (!isSafeImageSrc(imgSrc)) {
            console.error('Blocked unsafe image source for modal:', imgSrc);
            return;
        }
        currentImageSrc = imgSrc;
        modalOpener = opener;
        modalTitle.textContent = imgAlt || 'Diagram';

        // Clear previous content
        modalImageWrapper.innerHTML = '';

        // Use DOM APIs instead of innerHTML to prevent XSS from DOM-sourced values
        if (imgSrc.toLowerCase().endsWith('.svg') || imgSrc.toLowerCase().includes('.svg?')) {
            const obj = document.createElement('object');
            obj.type = 'image/svg+xml';
            obj.tabIndex = -1;
            obj.data = imgSrc;
            obj.style.cssText = 'width: 100%; height: 100%;';
            const fallbackImg = document.createElement('img');
            fallbackImg.src = imgSrc;
            fallbackImg.alt = imgAlt || 'Diagram';
            fallbackImg.style.cssText = 'max-width: 100%; max-height: 100%;';
            obj.appendChild(fallbackImg);
            modalImageWrapper.appendChild(obj);
        } else {
            const img = document.createElement('img');
            img.src = imgSrc;
            img.alt = imgAlt || 'Diagram';
            img.style.cssText = 'max-width: 100%; max-height: 100%; object-fit: contain;';
            modalImageWrapper.appendChild(img);
        }

        modal.showModal();
        modalClose.focus();
        console.log('Modal opened for:', imgSrc);
    }

    // Download SVG function
    function downloadSVG(src, name) {
        fetch(src)
            .then(response => response.blob())
            .then(blob => {
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = name.replace(/[^a-z0-9]/gi, '-').toLowerCase() + '.svg';
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                window.URL.revokeObjectURL(url);
            })
            .catch(err => {
                console.error('Failed to download diagram "' + name + '" from ' + src + ':', err);
                // Fallback: open in new tab
                window.open(src, '_blank');
            });
    }

    // Add action buttons to all diagram containers
    document.querySelectorAll('.diagram-container').forEach(container => {
        const img = container.querySelector('.diagram');
        if (!img) return;

        // Create action buttons container
        const actionsDiv = document.createElement('div');
        actionsDiv.className = 'image-actions';

        // Expand button
        const expandBtn = document.createElement('button');
        expandBtn.className = 'image-action-btn expand-btn';
        expandBtn.innerHTML = '+';
        expandBtn.title = 'View larger';
        expandBtn.setAttribute('aria-label', 'View larger diagram');

        // Download button
        const downloadBtn = document.createElement('button');
        downloadBtn.className = 'image-action-btn download-btn';
        downloadBtn.innerHTML = '⬇';
        downloadBtn.title = 'Download SVG';
        downloadBtn.setAttribute('aria-label', 'Download SVG');

        actionsDiv.appendChild(expandBtn);
        actionsDiv.appendChild(downloadBtn);
        container.insertBefore(actionsDiv, container.firstChild);

        // Expand button click handler
        expandBtn.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            openModal(img.src, img.alt, expandBtn);
        });

        // Download button click handler
        downloadBtn.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            downloadSVG(img.src, img.alt || 'diagram');
        });

        // Also allow clicking the image to expand
        img.style.cursor = 'pointer';
        img.addEventListener('click', function(e) {
            e.preventDefault();
            openModal(img.src, img.alt, expandBtn);
        });
    });

    // Close modal handlers
    modalClose.addEventListener('click', closeModal);
    modalCloseBtn.addEventListener('click', closeModal);

    modal.addEventListener('click', function(e) {
        if (e.target === modal) {
            closeModal();
        }
    });

    modal.addEventListener('cancel', e => {
        e.preventDefault();
        closeModal();
    });

    modal.addEventListener('keydown', e => {
        if (e.key === 'Tab' && e.target === (e.shiftKey ? modalClose : modalCloseBtn)) {
            e.preventDefault();
            (e.shiftKey ? modalCloseBtn : modalClose).focus();
        }
    });

    // Download from modal
    modalDownload.addEventListener('click', function() {
        const imageName = modalTitle.textContent || 'diagram';
        downloadSVG(currentImageSrc, imageName);
    });

    console.log('Image modal functionality initialized');
});
