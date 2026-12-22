// =================================================================
// INITIALIZATION & UTILITY FUNCTIONS
// =================================================================
 function openPDF(pdfPath) {
            // Method 1: Open PDF in new window/tab
            window.open(pdfPath, '_blank');
            
            // Method 2: Alternative - Create a new window with specific dimensions
            // window.open(pdfPath, '_blank', 'width=900,height=700,scrollbars=yes,resizable=yes');
            
            // Method 3: Alternative - For better control over PDF display
            // const newWindow = window.open('', '_blank', 'width=900,height=700,scrollbars=yes,resizable=yes');
            // newWindow.document.write(`
            //     <html>
            //         <head><title>PDF Viewer</title></head>
            //         <body style="margin:0;">
            //             <embed src="${pdfPath}" type="application/pdf" width="100%" height="100%">
            //         </body>
            //     </html>
            // `);
        }
// Ensure DOM is loaded before running scripts
document.addEventListener('DOMContentLoaded', function() {
    initializeAllComponents();
});

function initializeAllComponents() {
    initializeBlurEffect();
    initializeZoomEffect();
    initializeResponsiveElements();
    initializeSliders();
    initializeNavigation();
    initializeVideoPlayers();
    initializeFilterTabs();
    initializeScrollToTop();
}

// =================================================================
// BLUR EFFECT SYSTEM
// =================================================================

function initializeBlurEffect() {
    if (window.uniqueBlurEffectExecuted76591) return;
    window.uniqueBlurEffectExecuted76591 = true;
    
    const overlay = document.getElementById('unique-blur-effect-76591');
    
    setTimeout(function() {
        if (overlay) {
            overlay.style.opacity = '0';
            
            setTimeout(function() {
                if (overlay.parentNode) {
                    overlay.parentNode.removeChild(overlay);
                }
                delete window.uniqueBlurEffectExecuted76591;
            }, 500);
        }
    }, 1400);
}

// =================================================================
// ZOOM EFFECT SYSTEM
// =================================================================

function initializeZoomEffect() {
    const uniqueZoomEffectId = 'unique-zoom-effect-' + Math.floor(Math.random() * 100000);
    
    if (window[uniqueZoomEffectId]) return;
    window[uniqueZoomEffectId] = true;
    
    // Add CSS for zoom effect
    const style = document.createElement('style');
    style.id = uniqueZoomEffectId + '-style';
    style.textContent = `
        .${uniqueZoomEffectId}-hidden {
            opacity: 0;
            transform: scale(0.8);
            transition: opacity 0.5s ease-in-out, transform 0.5s ease-in-out;
        }
        
        .${uniqueZoomEffectId}-visible {
            opacity: 1;
            transform: scale(1);
            transition: opacity 0.5s ease-in-out, transform 0.5s ease-in-out;
        }
    `;
    document.head.appendChild(style);
    
    // Hide elements initially
    hideAllElements();
    
    function hideAllElements() {
        const bodyElements = Array.from(document.body.children);
        bodyElements.forEach(element => {
            if (element !== style && 
                element.tagName.toLowerCase() !== 'script' && 
                element.id !== 'unique-blur-effect-76591' &&
                !element.id.includes(uniqueZoomEffectId)) {
                element.classList.add(`${uniqueZoomEffectId}-hidden`);
            }
        });
    }
    
    function startZoomEffect() {
        const bodyElements = Array.from(document.body.children);
        let delay = 0;
        
        bodyElements.forEach(element => {
            if (element !== style && 
                element.tagName.toLowerCase() !== 'script' && 
                element.id !== 'unique-blur-effect-76591' &&
                !element.id.includes(uniqueZoomEffectId)) {
                setTimeout(() => {
                    element.classList.remove(`${uniqueZoomEffectId}-hidden`);
                    element.classList.add(`${uniqueZoomEffectId}-visible`);
                }, delay);
                delay += 10;
            }
        });
    }
    
    setTimeout(startZoomEffect, 1699);
    
    setTimeout(() => {
        delete window[uniqueZoomEffectId];
    }, 4000);
}

// =================================================================
// RESPONSIVE ELEMENTS
// =================================================================

function initializeResponsiveElements() {
    function checkMobile() {
        return window.innerWidth <= 768;
    }
    
    function handleResponsive() {
        const desktopNavs = document.querySelectorAll('.top-nav, .main-nav');
        const mobileElems = document.querySelectorAll('.mobile-top-bar, .mobile-red-header');
        
        if (checkMobile()) {
            desktopNavs.forEach(nav => nav.style.display = 'none');
            mobileElems.forEach(elem => elem.style.display = 'flex');
        } else {
            desktopNavs.forEach(nav => nav.style.display = 'flex');
            mobileElems.forEach(elem => elem.style.display = 'none');
        }
    }
    
    handleResponsive();
    window.addEventListener('resize', handleResponsive);
    
    // University name and logo fade-up effects
    window.addEventListener("load", function() {
        const nameEl = document.querySelector('.xuniversity-name');
        const logoEl = document.querySelector('.xuniversity-logo');
        
        if (nameEl) {
            setTimeout(() => nameEl.classList.add('fade-up'), 50);
        }
        
        if (logoEl) {
            setTimeout(() => logoEl.classList.add('fade-up'), 50);
        }
    });
}

// =================================================================
// SLIDER SYSTEMS
// =================================================================

function initializeSliders() {
    initializeAppleSlider();
    initializeMenuSlider();
}

function initializeAppleSlider() {
    const slider = document.getElementById('apple-slider');
    const prevBtn = document.querySelector('.apple-slider-nav.prev');
    const nextBtn = document.querySelector('.apple-slider-nav.next');
    
    if (!slider || !prevBtn || !nextBtn) return;
    
    let cardWidth = document.querySelector('.apple-card').offsetWidth;
    const gap = parseInt(window.getComputedStyle(slider).getPropertyValue('gap'));
    cardWidth = cardWidth + gap;
    
    function checkSliderPosition() {
        if (slider.scrollLeft <= 0) {
            prevBtn.style.opacity = '0.3';
            prevBtn.style.pointerEvents = 'none';
        } else {
            prevBtn.style.opacity = '1';
            prevBtn.style.pointerEvents = 'auto';
        }
        
        if (slider.scrollLeft >= slider.scrollWidth - slider.clientWidth - 5) {
            nextBtn.style.opacity = '0.3';
            nextBtn.style.pointerEvents = 'none';
        } else {
            nextBtn.style.opacity = '1';
            nextBtn.style.pointerEvents = 'auto';
        }
    }
    
    checkSliderPosition();
    
    prevBtn.addEventListener('click', function() {
        slider.scrollBy({ left: -cardWidth, behavior: 'smooth' });
        setTimeout(checkSliderPosition, 400);
    });
    
    nextBtn.addEventListener('click', function() {
        slider.scrollBy({ left: cardWidth, behavior: 'smooth' });
        setTimeout(checkSliderPosition, 400);
    });
    
    slider.addEventListener('scroll', checkSliderPosition);
    
    window.addEventListener('resize', function() {
        const card = document.querySelector('.apple-card');
        const computedGap = parseInt(window.getComputedStyle(slider).getPropertyValue('gap'));
        if (card && computedGap) {
            cardWidth = card.offsetWidth + computedGap;
        }
        checkSliderPosition();
    });
    
    // Touch events for mobile
    let touchStartX = 0;
    let touchEndX = 0;
    
    slider.addEventListener('touchstart', e => {
        touchStartX = e.changedTouches[0].screenX;
    }, {passive: true});
    
    slider.addEventListener('touchend', e => {
        touchEndX = e.changedTouches[0].screenX;
        handleSwipe();
    }, {passive: true});
    
    function handleSwipe() {
        const swipeThreshold = 50;
        if (touchEndX < touchStartX - swipeThreshold) {
            slider.scrollBy({ left: cardWidth, behavior: 'smooth' });
        } else if (touchEndX > touchStartX + swipeThreshold) {
            slider.scrollBy({ left: -cardWidth, behavior: 'smooth' });
        }
        setTimeout(checkSliderPosition, 400);
    }
}

function initializeMenuSlider() {
    const menuButtons = document.querySelectorAll('.menu-button-39');
    const tabPanels = document.querySelectorAll('.tab-panel-87');
    const sidebar43 = document.querySelector('.sidebar-43');
    const menuToggle67 = document.getElementById('menuToggle-67');
    const prevBtn67 = document.getElementById('prevBtn-67');
    const nextBtn67 = document.getElementById('nextBtn-67');
    
    if (!menuButtons.length) return;
    
    menuButtons.forEach(button => {
        button.addEventListener('click', () => {
            menuButtons.forEach(b => b.classList.remove('active-state-67'));
            button.classList.add('active-state-67');
            
            const targetId = button.getAttribute('data-target');
            tabPanels.forEach(panel => {
                panel.classList.remove('active-state-67');
                if (panel.id === targetId) {
                    panel.classList.add('active-state-67');
                }
            });
            
            if (window.innerWidth <= 768 && sidebar43) {
                sidebar43.classList.remove('sidebar-visible');
            }
        });
    });
    
    // Mobile menu toggle
    if (menuToggle67 && sidebar43) {
        menuToggle67.addEventListener('click', () => {
            sidebar43.style.display = (sidebar43.style.display === 'none' || !sidebar43.style.display)
                ? 'block'
                : 'none';
        });
    }
    
    // Navigation buttons
    if (prevBtn67) {
        prevBtn67.addEventListener('click', () => {
            let activeIndex = -1;
            menuButtons.forEach((button, index) => {
                if (button.classList.contains('active-state-67')) {
                    activeIndex = index;
                }
            });
            
            if (activeIndex > 0) {
                menuButtons[activeIndex - 1].click();
            } else {
                menuButtons[menuButtons.length - 1].click();
            }
        });
    }
    
    if (nextBtn67) {
        nextBtn67.addEventListener('click', () => {
            let activeIndex = -1;
            menuButtons.forEach((button, index) => {
                if (button.classList.contains('active-state-67')) {
                    activeIndex = index;
                }
            });
            
            if (activeIndex < menuButtons.length - 1) {
                menuButtons[activeIndex + 1].click();
            } else {
                menuButtons[0].click();
            }
        });
    }
    
    function checkScreenSize67() {
        if (window.innerWidth <= 768 && sidebar43) {
            sidebar43.classList.remove('sidebar-visible');
        } else if (sidebar43) {
            sidebar43.style.display = 'block';
        }
    }
    
    window.addEventListener('resize', checkScreenSize67);
    checkScreenSize67();
}






















// =================================================================
// NAVIGATION SYSTEMS
// =================================================================
//OLD
function initializeNavigation() {
    // Main navigation
    document.querySelectorAll('.nav-item-6234').forEach(item => {
        item.addEventListener('click', function() {
            document.querySelectorAll('.nav-item-6234').forEach(nav => nav.classList.remove('active-7234'));
            this.classList.add('active-7234');
        });
    });
    
    // Mobile menu toggle
    const mobileBtn = document.querySelector('.mobile-menu-btn-9234');
    const navMenu = document.querySelector('.nav-7234');
    
    if (mobileBtn && navMenu) {
        mobileBtn.addEventListener('click', function() {
            this.classList.toggle('active-9234');
            navMenu.classList.toggle('active-7234');
        });
    }
    
    // Course cards
    
    // Course cards
    document.querySelectorAll('.course-card-9234').forEach(card => {
    card.addEventListener('click', function() {
        const link = this.getAttribute('data-link');
        if (link) {
            window.location.href = link;  // Navigate to the target page
        }
    });
});

    
    // Activity cards
    document.querySelectorAll('.activity-8234').forEach(card => {
        card.addEventListener('click', function() {
            console.log('Opening activity:', this.querySelector('.card-title-8234').textContent);
        });
    });
    
    // Icon buttons
    document.querySelectorAll('.icon-btn-1234').forEach(btn => {
        btn.addEventListener('click', function() {
            console.log('Icon button clicked');
        });
    });
    
    // Sort dropdown
    const sortBtn = document.querySelector('.sort-7234');
    if (sortBtn) {
        sortBtn.addEventListener('click', function() {
            console.log('Opening sort options...');
        });
    }
}






























// // ================================================================= 
// // NAVIGATION SYSTEMS - FIXED FOR CONSISTENT CARD LAYOUT
// // ================================================================= 

// function initializeNavigation() {
//     // Main navigation
//     document.querySelectorAll('.nav-item-6234').forEach(item => {
//         item.addEventListener('click', function() {
//             document.querySelectorAll('.nav-item-6234').forEach(nav => nav.classList.remove('active-7234'));
//             this.classList.add('active-7234');
//         });
//     });

//     // Mobile menu toggle
//     const mobileBtn = document.querySelector('.mobile-menu-btn-9234');
//     const navMenu = document.querySelector('.nav-7234');

//     if (mobileBtn && navMenu) {
//         mobileBtn.addEventListener('click', function() {
//             this.classList.toggle('active-9234');
//             navMenu.classList.toggle('active-7234');
//         });
//     }

//     // Course cards - FIXED: Remove any layout manipulation
//     document.querySelectorAll('.course-card-9234').forEach(card => {
//         card.addEventListener('click', function() {
//             console.log('Opening course:', this.querySelector('.course-title-8234').textContent);
//             // REMOVED: Any code that changes card layout or transforms them to profile pictures
//         });
//     });

//     // Activity cards - FIXED: Remove any layout manipulation  
//     document.querySelectorAll('.activity-8234').forEach(card => {
//         card.addEventListener('click', function() {
//             console.log('Opening activity:', this.querySelector('.card-title-8234').textContent);
//             // REMOVED: Any code that changes card layout or transforms them to profile pictures
//         });
//     });

//     // Icon buttons
//     document.querySelectorAll('.icon-btn-1234').forEach(btn => {
//         btn.addEventListener('click', function() {
//             console.log('Icon button clicked');
//         });
//     });

//     // Sort dropdown
//     const sortBtn = document.querySelector('.sort-7234');
//     if (sortBtn) {
//         sortBtn.addEventListener('click', function() {
//             console.log('Opening sort options...');
//         });
//     }

//     // FIXED: Initialize responsive behavior without layout changes
//     initializeResponsiveFeatures();
// }

// // ================================================================= 
// // RESPONSIVE FEATURES - FIXED TO MAINTAIN CONSISTENT LAYOUT
// // ================================================================= 

// function initializeResponsiveFeatures() {
//     // Scroll progress bar
//     const scrollProgress = document.querySelector('.scroll-progress') || createScrollProgress();
    
//     // Floating action button
//     const fab = document.querySelector('.fab') || createFloatingActionButton();
    
//     // Window resize handler - FIXED: No layout manipulation
//     window.addEventListener('resize', function() {
//         // REMOVED: Any code that changes card layout based on screen size
//         updateScrollProgress();
//         updateFloatingButton();
//     });

//     // Scroll handler
//     window.addEventListener('scroll', function() {
//         updateScrollProgress();
//         updateFloatingButton();
//     });

//     // Touch and gesture support for mobile
//     initializeTouchSupport();
// }

// function createScrollProgress() {
//     const progressBar = document.createElement('div');
//     progressBar.className = 'scroll-progress';
//     document.body.appendChild(progressBar);
//     return progressBar;
// }

// function createFloatingActionButton() {
//     const fab = document.createElement('button');
//     fab.className = 'fab';
//     fab.innerHTML = '↑';
//     fab.addEventListener('click', function() {
//         window.scrollTo({ top: 0, behavior: 'smooth' });
//     });
//     document.body.appendChild(fab);
//     return fab;
// }

// function updateScrollProgress() {
//     const scrollProgress = document.querySelector('.scroll-progress');
//     if (scrollProgress) {
//         const winScroll = document.body.scrollTop || document.documentElement.scrollTop;
//         const height = document.documentElement.scrollHeight - document.documentElement.clientHeight;
//         const scrolled = (winScroll / height) * 100;
//         scrollProgress.style.width = scrolled + '%';
//     }
// }

// function updateFloatingButton() {
//     const fab = document.querySelector('.fab');
//     if (fab) {
//         if (window.scrollY > 300) {
//             fab.classList.add('show');
//         } else {
//             fab.classList.remove('show');
//         }
//     }
// }

// function initializeTouchSupport() {
//     // Touch support for mobile devices
//     let touchStartX = 0;
//     let touchStartY = 0;

//     document.addEventListener('touchstart', function(e) {
//         touchStartX = e.touches[0].clientX;
//         touchStartY = e.touches[0].clientY;
//     });

//     document.addEventListener('touchmove', function(e) {
//         if (!touchStartX || !touchStartY) return;

//         const touchEndX = e.touches[0].clientX;
//         const touchEndY = e.touches[0].clientY;
//         const diffX = touchStartX - touchEndX;
//         const diffY = touchStartY - touchEndY;

//         // Handle swipe gestures if needed
//         if (Math.abs(diffX) > Math.abs(diffY)) {
//             if (diffX > 50) {
//                 // Left swipe
//                 console.log('Left swipe detected');
//             } else if (diffX < -50) {
//                 // Right swipe
//                 console.log('Right swipe detected');
//             }
//         }
//     });
// }

// // ================================================================= 
// // CARD FILTERING AND SORTING - FIXED TO MAINTAIN LAYOUT
// // ================================================================= 

// function initializeFiltering() {
//     // Filter buttons
//     document.querySelectorAll('.filter-tab-8234').forEach(tab => {
//         tab.addEventListener('click', function() {
//             // Update active filter
//             document.querySelectorAll('.filter-tab-8234').forEach(t => t.classList.remove('active-8234'));
//             this.classList.add('active-8234');
            
//             // Filter cards without changing layout
//             const filterValue = this.dataset.filter || 'all';
//             filterCards(filterValue);
//         });
//     });

//     // Sort functionality
//     const sortDropdown = document.querySelector('.sort-7234');
//     if (sortDropdown) {
//         sortDropdown.addEventListener('change', function() {
//             const sortValue = this.value;
//             sortCards(sortValue);
//         });
//     }
// }

// function filterCards(filterValue) {
//     const cards = document.querySelectorAll('.course-card-9234');
    
//     cards.forEach(card => {
//         if (filterValue === 'all') {
//             card.style.display = 'block';
//         } else {
//             const cardType = card.dataset.type || card.querySelector('.course-type-7234')?.textContent?.toLowerCase();
//             if (cardType && cardType.includes(filterValue)) {
//                 card.style.display = 'block';
//             } else {
//                 card.style.display = 'none';
//             }
//         }
//     });

//     // FIXED: Re-trigger animations for visible cards without layout changes
//     triggerCardAnimations();
// }

// function sortCards(sortValue) {
//     const cardContainer = document.querySelector('.course-grid-8234');
//     const cards = Array.from(cardContainer.querySelectorAll('.course-card-9234'));
    
//     cards.sort((a, b) => {
//         switch(sortValue) {
//             case 'name':
//                 const titleA = a.querySelector('.course-title-8234').textContent;
//                 const titleB = b.querySelector('.course-title-8234').textContent;
//                 return titleA.localeCompare(titleB);
//             case 'date':
//                 // Sort by date if available
//                 return 0; // Default order
//             case 'progress':
//                 // Sort by progress if available
//                 return 0; // Default order
//             default:
//                 return 0;
//         }
//     });

//     // Re-append sorted cards
//     cards.forEach(card => cardContainer.appendChild(card));
    
//     // FIXED: Re-trigger animations without layout changes
//     triggerCardAnimations();
// }

// function triggerCardAnimations() {
//     const visibleCards = document.querySelectorAll('.course-card-9234:not([style*="display: none"])');
    
//     visibleCards.forEach((card, index) => {
//         card.style.animation = 'none';
//         card.offsetHeight; // Trigger reflow
//         card.style.animation = `fadeInUp 0.8s ease forwards`;
//         card.style.animationDelay = `${index * 0.1}s`;
//     });
// }

// // ================================================================= 
// // SEARCH FUNCTIONALITY - FIXED TO MAINTAIN LAYOUT
// // ================================================================= 

// function initializeSearch() {
//     const searchInput = document.querySelector('.search-input-7234');
    
//     if (searchInput) {
//         searchInput.addEventListener('input', function() {
//             const searchTerm = this.value.toLowerCase().trim();
//             searchCards(searchTerm);
//         });
//     }
// }

// function searchCards(searchTerm) {
//     const cards = document.querySelectorAll('.course-card-9234');
    
//     cards.forEach(card => {
//         const title = card.querySelector('.course-title-8234').textContent.toLowerCase();
//         const type = card.querySelector('.course-type-7234')?.textContent?.toLowerCase() || '';
        
//         if (title.includes(searchTerm) || type.includes(searchTerm) || searchTerm === '') {
//             card.style.display = 'block';
//         } else {
//             card.style.display = 'none';
//         }
//     });

//     // FIXED: Re-trigger animations without layout changes
//     triggerCardAnimations();
// }

// // ================================================================= 
// // INITIALIZATION - FIXED TO MAINTAIN CONSISTENT LAYOUT
// // ================================================================= 

// document.addEventListener('DOMContentLoaded', function() {
//     initializeNavigation();
//     initializeFiltering();
//     initializeSearch();
    
//     // REMOVED: Any code that detects screen size and changes card layout
//     // REMOVED: Any code that transforms cards to profile pictures on mobile
    
//     console.log('Navigation system initialized - maintaining consistent card layout');
// });

// // ================================================================= 
// // UTILITY FUNCTIONS - FIXED TO AVOID LAYOUT MANIPULATION
// // ================================================================= 

// function getScreenSize() {
//     return {
//         width: window.innerWidth,
//         height: window.innerHeight,
//         isMobile: window.innerWidth <= 768,
//         isTablet: window.innerWidth > 768 && window.innerWidth <= 1024,
//         isDesktop: window.innerWidth > 1024
//     };
// }

// // FIXED: Remove any functions that change card layout based on screen size
// // REMOVED: toggleCardLayout(), switchToProfileView(), switchToFullView(), etc.

// // Keep only utility functions that don't affect layout
// function debounce(func, wait) {
//     let timeout;
//     return function executedFunction(...args) {
//         const later = () => {
//             clearTimeout(timeout);
//             func(...args);
//         };
//         clearTimeout(timeout);
//         timeout = setTimeout(later, wait);
//     };
// }

// function throttle(func, limit) {
//     let inThrottle;
//     return function() {
//         const args = arguments;
//         const context = this;
//         if (!inThrottle) {
//             func.apply(context, args);
//             inThrottle = true;
//             setTimeout(() => inThrottle = false, limit);
//         }
//     };
// }






























































//old 












// =================================================================
// VIDEO PLAYER SYSTEMS
// =================================================================

// function initializeVideoPlayers() {
//     initializeMainVideoPlayer();
//     initializeYouTubeVideos();
//     initializeVideoControls();
//     initializeFilterAnimations();
// }

// function initializeMainVideoPlayer() {
//     class VideoPlayer {
//         constructor() {
//             this.video = document.querySelector('.video-player');
//             this.controls = document.getElementById('videoControls');
//             this.volumeBtn = document.getElementById('volumeBtn');
            
//             if (!this.video || !this.controls || !this.volumeBtn) return;
            
//             this.isMuted = true;
//             this.controlsTimeout = null;
            
//             this.init();
//         }

//         init() {
//             this.setupEventListeners();
//             this.setupAutoHideControls();
            
//             this.video.volume = 0.8;
//             this.video.muted = true;
//         }

//         setupEventListeners() {
//             this.volumeBtn.addEventListener('click', () => this.toggleMute());
//             this.video.addEventListener('touchstart', () => this.showControls());
//             this.video.addEventListener('click', () => this.showControls());
//         }

//         setupAutoHideControls() {
//             const container = document.querySelector('.video-container');
//             if (!container) return;
            
//             const showControls = () => {
//                 this.controls.classList.remove('hidden');
//                 this.resetControlsTimeout();
//             };

//             const hideControls = () => {
//                 this.controls.classList.add('hidden');
//             };

//             container.addEventListener('mousemove', showControls);
//             container.addEventListener('mouseenter', showControls);
//             container.addEventListener('mouseleave', hideControls);
            
//             this.resetControlsTimeout = () => {
//                 clearTimeout(this.controlsTimeout);
//                 this.controlsTimeout = setTimeout(hideControls, 3000);
//             };
            
//             this.resetControlsTimeout();
//         }

//         showControls() {
//             this.controls.classList.remove('hidden');
//             this.resetControlsTimeout();
//         }

//         toggleMute() {
//             this.video.muted = !this.video.muted;
//             this.isMuted = this.video.muted;
//             this.volumeBtn.textContent = this.isMuted ? '🔇' : '🔊';
//         }
//     }
    
//     new VideoPlayer();
// }

// function initializeYouTubeVideos() {
//     let players = {};

//     window.onYouTubeIframeAPIReady = function() {
//         document.querySelectorAll('.play-btn-1234').forEach(button => {
//             const videoId = button.getAttribute('data-video-id');
//             const videoContainer = button.nextElementSibling;
//             const iframe = videoContainer.querySelector('iframe');
            
//             if (iframe) {
//                 const player = new YT.Player(iframe, {
//                     events: {
//                         'onReady': (event) => {
//                             players[videoId] = event.target;
//                         }
//                     }
//                 });
//             }
//         });
//     };

//     document.querySelectorAll('.play-btn-1234').forEach(button => {
//         button.addEventListener('click', () => {
//             const videoId = button.getAttribute('data-video-id');
//             const videoContainer = button.nextElementSibling;
//             const isPlaying = videoContainer.classList.contains('active');

//             Object.keys(players).forEach(id => {
//                 if (id !== videoId && players[id]) {
//                     players[id].pauseVideo();
//                     const otherContainer = document.querySelector(`.play-btn-1234[data-video-id="${id}"]`).nextElementSibling;
//                     otherContainer.classList.remove('active');
//                     document.querySelector(`.play-btn-1234[data-video-id="${id}"]`).classList.remove('playing');
//                 }
//             });

//             if (isPlaying) {
//                 players[videoId].pauseVideo();
//                 videoContainer.classList.remove('active');
//                 button.classList.remove('playing');
//             } else {
//                 videoContainer.classList.add('active');
//                 players[videoId].playVideo();
//                 button.classList.add('playing');
//             }
//         });
//     });
// }

// function initializeVideoControls() {
//     // Sound toggle buttons
//     document.querySelectorAll('.sound-btn-1234').forEach(button => {
//         button.addEventListener('click', () => {
//             const playerId = button.getAttribute('data-player-id');
//             const video = document.getElementById(playerId);
//             if (video) {
//                 video.muted = !video.muted;
//                 button.classList.toggle('muted', video.muted);
//             }
//         });
//     });

//     // Play/pause buttons
//     document.querySelectorAll('.play-btn-1234').forEach(button => {
//         button.addEventListener('click', () => {
//             const videoId = button.getAttribute('data-video-id');
//             const video = document.getElementById(`player-${videoId}`);
//             if (video) {
//                 if (video.paused) {
//                     video.play();
//                     button.textContent = 'Pause';
//                 } else {
//                     video.pause();
//                     button.textContent = 'Play';
//                 }
//             }
//         });
//     });
// }


        // =================================================================
        // VIDEO PLAYER SYSTEMS
        // =================================================================

        function initializeVideoPlayers() {
            initializeMainVideoPlayer();
            initializeVideoControls();
            initializeNavigationSystem();
            initializeFilterAnimations();
        }

        function initializeMainVideoPlayer() {
            class VideoPlayer {
                constructor() {
                    this.videos = document.querySelectorAll('.VideoElement__11nop__123qrs');
                    this.playButtons = document.querySelectorAll('.PlayButton__33zab__789cde');
                    this.videoOverlays = document.querySelectorAll('.VideoOverlay__22tuv__456wxy');
                    this.thumbnails = document.querySelectorAll('.VideoThumbnail__11thumb__123abc');
                    
                    if (!this.videos.length) return;
                    
                    this.currentPlayingVideo = null;
                    this.controlsTimeout = null;
                    
                    this.init();
                }

                init() {
                    this.setupEventListeners();
                    this.setupAutoHideControls();
                    
                    // Set initial volume and muted state
                    this.videos.forEach(video => {
                        video.volume = 0.8;
                        video.muted = true;
                    });
                }

                setupEventListeners() {
                    // Play button listeners
                    this.playButtons.forEach(button => {
                        button.addEventListener('click', (e) => {
                            e.stopPropagation();
                            this.handlePlayButtonClick(button);
                        });
                    });

                    // Video overlay listeners (but not for thumbnail clicks)
                    this.videoOverlays.forEach(overlay => {
                        overlay.addEventListener('click', (e) => {
                            e.stopPropagation();
                            // Only handle if it's not a play button click
                            if (!e.target.closest('.PlayButton__33zab__789cde')) {
                                this.handleOverlayClick(overlay);
                            }
                        });
                    });

                    // Video event listeners
                    this.videos.forEach(video => {
                        video.addEventListener('play', () => this.handleVideoPlay(video));
                        video.addEventListener('pause', () => this.handleVideoPause(video));
                        video.addEventListener('ended', () => this.handleVideoEnded(video));
                        video.addEventListener('touchstart', () => this.showControls(video));
                        video.addEventListener('click', () => this.togglePlayPause(video));
                    });
                }

                handlePlayButtonClick(button) {
                    const videoWrapper = button.closest('.VideoWrapper__00hij__890klm');
                    const video = videoWrapper.querySelector('.VideoElement__11nop__123qrs');
                    const thumbnail = videoWrapper.querySelector('.VideoThumbnail__11thumb__123abc');
                    
                    this.pauseAllOtherVideos(video);
                    
                    // Hide thumbnail when play button is clicked
                    if (thumbnail && video.paused) {
                        thumbnail.classList.add('hidden');
                    }
                    
                    this.togglePlayPause(video);
                }

                handleOverlayClick(overlay) {
                    const video = overlay.parentElement.querySelector('.VideoElement__11nop__123qrs');
                    const thumbnail = overlay.parentElement.querySelector('.VideoThumbnail__11thumb__123abc');
                    
                    this.pauseAllOtherVideos(video);
                    
                    // Hide thumbnail when overlay is clicked (but not play button)
                    if (thumbnail && video.paused) {
                        thumbnail.classList.add('hidden');
                    }
                    
                    this.togglePlayPause(video);
                }

                togglePlayPause(video) {
                    if (video.paused) {
                        video.play();
                    } else {
                        video.pause();
                    }
                }

                pauseAllOtherVideos(currentVideo) {
                    this.videos.forEach(video => {
                        if (video !== currentVideo && !video.paused) {
                            video.pause();
                        }
                    });
                }

                handleVideoPlay(video) {
                    this.currentPlayingVideo = video;
                    const overlay = video.parentElement.querySelector('.VideoOverlay__22tuv__456wxy');
                    const playButton = video.parentElement.querySelector('.PlayButton__33zab__789cde');
                    const thumbnail = video.parentElement.querySelector('.VideoThumbnail__11thumb__123abc');
                    
                    if (overlay) overlay.style.display = 'none';
                    if (playButton) playButton.textContent = '⏸';
                    if (thumbnail) thumbnail.classList.add('hidden');
                    
                    this.showControls(video);
                }

                handleVideoPause(video) {
                    const overlay = video.parentElement.querySelector('.VideoOverlay__22tuv__456wxy');
                    const playButton = video.parentElement.querySelector('.PlayButton__33zab__789cde');
                    const thumbnail = video.parentElement.querySelector('.VideoThumbnail__11thumb__123abc');
                    
                    if (overlay) overlay.style.display = 'flex';
                    if (playButton) playButton.textContent = '▶';
                    // Show thumbnail again when video is paused
                    if (thumbnail) thumbnail.classList.remove('hidden');
                    
                    if (this.currentPlayingVideo === video) {
                        this.currentPlayingVideo = null;
                    }
                }

                handleVideoEnded(video) {
                    this.handleVideoPause(video);
                }

                setupAutoHideControls() {
                    const videoWrappers = document.querySelectorAll('.VideoWrapper__00hij__890klm');
                    
                    videoWrappers.forEach(wrapper => {
                        const video = wrapper.querySelector('.VideoElement__11nop__123qrs');
                        const overlay = wrapper.querySelector('.VideoOverlay__22tuv__456wxy');
                        
                        if (!video || !overlay) return;
                        
                        const showControls = () => {
                            overlay.style.opacity = '1';
                            this.resetControlsTimeout(overlay);
                        };

                        const hideControls = () => {
                            if (!video.paused) {
                                overlay.style.opacity = '0';
                            }
                        };

                        wrapper.addEventListener('mousemove', showControls);
                        wrapper.addEventListener('mouseenter', showControls);
                        wrapper.addEventListener('mouseleave', hideControls);
                        
                        wrapper.resetControlsTimeout = () => {
                            clearTimeout(wrapper.controlsTimeout);
                            wrapper.controlsTimeout = setTimeout(hideControls, 3000);
                        };
                    });
                }

                resetControlsTimeout(overlay) {
                    const wrapper = overlay.closest('.VideoWrapper__00hij__890klm');
                    if (wrapper && wrapper.resetControlsTimeout) {
                        wrapper.resetControlsTimeout();
                    }
                }

                showControls(video) {
                    const overlay = video.parentElement.querySelector('.VideoOverlay__22tuv__456wxy');
                    if (overlay) {
                        overlay.style.opacity = '1';
                        this.resetControlsTimeout(overlay);
                    }
                }

                toggleMute(video) {
                    video.muted = !video.muted;
                    // Update mute button if exists
                    const muteButton = video.parentElement.querySelector('.MuteButton__44mute__789btn');
                    if (muteButton) {
                        muteButton.textContent = video.muted ? '🔇' : '🔊';
                    }
                }
            }
            
            new VideoPlayer();
        }

        function initializeVideoControls() {
            // Additional video controls can be added here
            const videos = document.querySelectorAll('.VideoElement__11nop__123qrs');
            
            videos.forEach(video => {
                // Add keyboard controls
                video.addEventListener('keydown', (e) => {
                    switch(e.key) {
                        case ' ':
                            e.preventDefault();
                            video.paused ? video.play() : video.pause();
                            break;
                        case 'ArrowLeft':
                            e.preventDefault();
                            video.currentTime -= 10;
                            break;
                        case 'ArrowRight':
                            e.preventDefault();
                            video.currentTime += 10;
                            break;
                        case 'ArrowUp':
                            e.preventDefault();
                            video.volume = Math.min(1, video.volume + 0.1);
                            break;
                        case 'ArrowDown':
                            e.preventDefault();
                            video.volume = Math.max(0, video.volume - 0.1);
                            break;
                        case 'm':
                            e.preventDefault();
                            video.muted = !video.muted;
                            break;
                    }
                });
            });
        }

        function initializeNavigationSystem() {
            const navButtons = document.querySelectorAll('.NavButton__77pqr__789stu');
            const videoGrid = document.getElementById('videoGrid');
            const videoCards = document.querySelectorAll('.VideoCard__99bcd__567efg');

            navButtons.forEach(button => {
                button.addEventListener('click', function() {
                    // Pause all videos when switching categories
                    document.querySelectorAll('.VideoElement__11nop__123qrs').forEach(video => {
                        if (!video.paused) {
                            video.pause();
                        }
                    });

                    // Remove active class from all buttons
                    navButtons.forEach(btn => btn.classList.remove('active'));
                    // Add active class to clicked button
                    this.classList.add('active');

                    const category = this.dataset.category;
                    
                    // Filter videos based on category
                    videoCards.forEach(card => {
                        if (category === 'all' || card.dataset.category === category) {
                            card.style.display = 'block';
                            card.style.opacity = '0';
                            setTimeout(() => {
                                card.style.opacity = '1';
                            }, 100);
                        } else {
                            card.style.display = 'none';
                        }
                    });

                    // Scroll to the first visible video
                    setTimeout(() => {
                        const firstVisibleCard = document.querySelector('.VideoCard__99bcd__567efg[style*="display: block"], .VideoCard__99bcd__567efg:not([style])');
                        if (firstVisibleCard) {
                            firstVisibleCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }
                    }, 150);
                });
            });
        }

        function initializeFilterAnimations() {
            // Add smooth transitions for filtering
            const videoCards = document.querySelectorAll('.VideoCard__99bcd__567efg');
            videoCards.forEach(card => {
                card.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
            });
        }

        // Initialize everything when DOM is loaded
        document.addEventListener('DOMContentLoaded', function() {
            initializeVideoPlayers();
        });

        // Also initialize if DOM is already loaded
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', initializeVideoPlayers);
        } else {
            initializeVideoPlayers();
        }










































function initializeFilterAnimations() {
    class SmoothFilterAnimation {
        constructor(filterElement) {
            this.filter = filterElement;
            this.parent = filterElement.querySelector('.parent-container');
            this.videoWrapper = filterElement.querySelector('.rounded-video-wrapper');
            this.videoElement = filterElement.querySelector('.rounded-video-wrapper video');
            this.isAnimating = false;
            this.isExpanded = false;
            
            this.initialValues = {
                filter: { height: 53, borderRadius: 50 },
                video: { width: 100, height: 53, borderRadius: 50, top: 1 }
            };
            
            this.targetValues = {
                filter: { height: 300, borderRadius: 30 },
                video: { width: 710, height: 300, borderRadius: 30, top: 3 }
            };
            
            this.init();
        }
        
        init() {
            // Add click listener to the filter element for expansion (with event delegation)
            this.filter.addEventListener('click', (e) => this.handleFilterClick(e));
            
            // Add click listener to document for outside clicks (collapse)
            document.addEventListener('click', (e) => this.handleDocumentClick(e));
            
            // Add mouse leave listener for immediate collapse when cursor leaves
            this.filter.addEventListener('mouseleave', () => this.handleMouseLeave());
            
            // Prevent event bubbling on filter clicks to avoid triggering document click
            this.filter.addEventListener('click', (e) => {
                e.stopPropagation();
            });
            
            // Ensure all child elements also trigger expansion when clicked
            this.addChildClickListeners();
        }
        
        addChildClickListeners() {
            // Get all child elements within the filter
            const allChildren = this.filter.querySelectorAll('*');
            
            allChildren.forEach(child => {
                child.addEventListener('click', (e) => {
                    // Stop propagation to prevent multiple handlers
                    e.stopPropagation();
                    
                    // Trigger expansion if not expanded
                    if (!this.isExpanded && !this.isAnimating) {
                        this.animateToExpanded();
                    }
                });
            });
        }
        
        handleFilterClick(e) {
            // Expand if not expanded and not animating
            if (!this.isExpanded && !this.isAnimating) {
                this.animateToExpanded();
            }
            // If already expanded, do nothing (no collapse on internal clicks)
        }
        
        handleDocumentClick(e) {
            // Check if click is outside the filter element
            if (!this.filter.contains(e.target) && this.isExpanded && !this.isAnimating) {
                this.animateToCollapsed();
            }
        }
        
        handleMouseLeave() {
            // Collapse immediately when mouse leaves the filter area
            if (this.isExpanded && !this.isAnimating) {
                this.animateToCollapsed();
            }
        }
        
        animateToExpanded() {
            if (this.isAnimating || this.isExpanded) return;
            this.animate(this.initialValues, this.targetValues, () => {
                this.isExpanded = true;
            });
        }
        
        animateToCollapsed() {
            if (this.isAnimating || !this.isExpanded) return;
            this.animate(this.targetValues, this.initialValues, () => {
                this.isExpanded = false;
            });
        }
        
        animate(from, to, callback) {
            this.isAnimating = true;
            const duration = 600;
            const startTime = performance.now();
            
            const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
            
            const animateFrame = (currentTime) => {
                const elapsed = currentTime - startTime;
                const progress = Math.min(elapsed / duration, 1);
                const easedProgress = easeOutCubic(progress);
                
                const filterHeight = from.filter.height + (to.filter.height - from.filter.height) * easedProgress;
                const filterBorderRadius = from.filter.borderRadius + (to.filter.borderRadius - from.filter.borderRadius) * easedProgress;
                
                const videoWidth = from.video.width + (to.video.width - from.video.width) * easedProgress;
                const videoHeight = from.video.height + (to.video.height - from.video.height) * easedProgress;
                const videoBorderRadius = from.video.borderRadius + (to.video.borderRadius - from.video.borderRadius) * easedProgress;
                const videoTop = from.video.top + (to.video.top - from.video.top) * easedProgress;
                
                this.filter.style.height = `${filterHeight}px`;
                this.filter.style.borderRadius = `${filterBorderRadius}px`;

                this.videoWrapper.style.width = `${videoWidth}px`;
                this.videoWrapper.style.height = `${videoHeight}px`;
                this.videoWrapper.style.borderRadius = `${videoBorderRadius}px`;
                this.videoWrapper.style.top = `${videoTop}px`;
                
                if (this.videoElement) {
                    this.videoElement.style.width = `${videoWidth}px`;
                    this.videoElement.style.height = `${videoHeight}px`;
                    this.videoElement.style.borderRadius = `${videoBorderRadius}px`;
                }
                
                if (progress < 1) {
                    requestAnimationFrame(animateFrame);
                } else {
                    this.isAnimating = false;
                    if (callback) callback();
                }
            };
            
            requestAnimationFrame(animateFrame);
        }
    }
    
    document.querySelectorAll('.filter-7234').forEach(filter => {
        new SmoothFilterAnimation(filter);
    });
}

// =================================================================
// FILTER TAB SYSTEM
// =================================================================

function initializeFilterTabs() {
    const tabContents = {
  'All': 'Welcome to IATX Edge – AVS, your all-in-one destination for top-tier science entrance coaching. From IAT and NEST to selected JEE support, we empower aspirants with a balanced blend of concept clarity, rigorous practice, and mentorship. Experience structured learning crafted for ambitious minds across disciplines.',
  
  'IAT': 'Master the IISER Aptitude Test with our dedicated IAT program. We focus on deep conceptual understanding, problem-solving strategies, and regular mock tests modeled on the latest exam pattern. At IATX Edge – AVS, we prepare you not just to qualify, but to excel.',
  
  'NEST': 'Crack the NEST exam with precision through our specialized modules. Our expert faculty helps you navigate the unique structure of NISER & CEBS admissions with targeted physics, chemistry, biology, and math training. Learn smarter with structured content and performance tracking.',
  
  'JEE': 'For those targeting JEE alongside science entrances, we offer focused academic support tailored for core concepts and application-based questions. Our selective JEE modules complement your JEE prep without overloading, ensuring strategic and efficient learning.'
};
    
    function initTabSystem() {
        const filterContainer = document.querySelector('.filter-7234');
        const tabs = document.querySelectorAll('.filter-tab-8234');
        
        if (!filterContainer || tabs.length === 0) return;
        
        let contentArea = filterContainer.querySelector('.tab-content-display');
        if (!contentArea) {
            contentArea = document.createElement('div');
            contentArea.className = 'tab-content-display';
            contentArea.style.cssText = `
                position: absolute;
                top: 80px;
                left: 19px;
                width: 40%;
                height: 100%;
                color: #fff;
                font-family: 'Rethink Sans', sans-serif;
                font-size: 16px;
                line-height: 1.4;
                padding: 10px;
                box-sizing: border-box;
                overflow: hidden;
                word-wrap: break-word;
                z-index: 1;
            `;
            
            if (window.innerWidth <= 768) {
                contentArea.style.width = '90%';
            }
            
            filterContainer.style.position = 'relative';
            filterContainer.style.overflow = 'hidden';
            filterContainer.appendChild(contentArea);
        }
        
        const activeTab = document.querySelector('.filter-tab-8234.active-9234');
        if (activeTab) {
            const tabText = activeTab.textContent.trim();
            contentArea.textContent = tabContents[tabText] || tabContents['All'];
        }
        
        tabs.forEach(tab => {
            const newTab = tab.cloneNode(true);
            tab.parentNode.replaceChild(newTab, tab);
            
            newTab.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                
                document.querySelectorAll('.filter-tab-8234').forEach(t => {
                    t.classList.remove('active-9234');
                });
                
                this.classList.add('active-9234');
                
                const tabText = this.textContent.trim();
                const content = tabContents[tabText] || tabContents['All'];
                contentArea.textContent = content;
                
                contentArea.style.opacity = '0';
                setTimeout(() => {
                    contentArea.style.opacity = '1';
                }, 50);
            });
        });
    }
    
    function handleResize() {
        const contentArea = document.querySelector('.tab-content-display');
        if (contentArea) {
            if (window.innerWidth <= 768) {
                contentArea.style.width = '90%';
            } else {
                contentArea.style.width = '40%';
            }
        }
    }
    
    initTabSystem();
    window.addEventListener('resize', handleResize);
    
    // General filter tab functionality
    document.querySelectorAll('.filter-tab-8234').forEach(tab => {
        tab.addEventListener('click', function() {
            document.querySelectorAll('.filter-tab-8234').forEach(t => t.classList.remove('active-9234'));
            this.classList.add('active-9234');
        });
    });
}
// =================================================================
// UTILITY FUNCTIONS
// =================================================================

function initializeScrollToTop() {
    document.querySelectorAll('.scroll-to-top-1234').forEach(button => {
        button.addEventListener('click', () => {
            window.scrollTo({
                top: 0,
                behavior: 'smooth'
            });
        });
    });
}



// =================================================================
// EXTERNAL LIBRARIES
// =================================================================
// YouTube iframe API ready callback
        function onYouTubeIframeAPIReady() {
            console.log('YouTube iframe API is ready');
            // You can initialize YouTube players here if needed
        }

        // Load YouTube iframe API
        if (!window.YT) {
            const script = document.createElement('script');
            script.src = 'https://www.youtube.com/iframe_api';
            document.head.appendChild(script);
        }

        // Optional: Add click tracking or other interactions
        document.addEventListener('DOMContentLoaded', function() {
            const videoCards = document.querySelectorAll('.VideoCard__99bcd__567efg');
            
            videoCards.forEach(card => {
                card.addEventListener('click', function(e) {
                    // Handle card click if needed
                    console.log('Video card clicked:', this.dataset.category);
                });
            });
        });































class VideoCard_345_yt67_oiu89__er45MAINCARD_x {
            constructor(cardId) {
                this.card = document.getElementById(cardId);
                this.video = this.card.querySelector('.video-element_345_yt67_oiu89__er45MAINCARD_x');
                this.thumbnail = this.card.querySelector('.thumbnail_345_yt67_oiu89__er45MAINCARD_x');
                this.playPauseBtn = this.card.querySelector('#playPauseBtn_345_yt67_oiu89__er45MAINCARD_x');
                this.replayBtn = this.card.querySelector('#replayBtn_345_yt67_oiu89__er45MAINCARD_x');
                this.progressContainer = this.card.querySelector('#progressContainer_345_yt67_oiu89__er45MAINCARD_x');
                this.progressBar = this.card.querySelector('#progressBar_345_yt67_oiu89__er45MAINCARD_x');
                
                this.isPlaying = false;
                this.init();
            }

            init() {
                // Thumbnail click to play
                this.thumbnail.addEventListener('click', () => {
                    this.play();
                });

                // Play/Pause button
                this.playPauseBtn.addEventListener('click', () => {
                    this.togglePlayPause();
                });

                // Replay button
                this.replayBtn.addEventListener('click', () => {
                    this.replay();
                });

                // Progress bar click
                this.progressContainer.addEventListener('click', (e) => {
                    this.seek(e);
                });

                // Video events
                this.video.addEventListener('timeupdate', () => {
                    this.updateProgress();
                });

                this.video.addEventListener('ended', () => {
                    this.onVideoEnd();
                });

                this.video.addEventListener('loadedmetadata', () => {
                    this.updateProgress();
                });
            }

            play() {
                this.video.play();
                this.isPlaying = true;
                this.thumbnail.classList.add('hidden_345_yt67_oiu89__er45MAINCARD_x');
                this.playPauseBtn.textContent = '⏸';
            }

            pause() {
                this.video.pause();
                this.isPlaying = false;
                this.thumbnail.classList.remove('hidden_345_yt67_oiu89__er45MAINCARD_x');
                this.playPauseBtn.textContent = '▶';
            }

            togglePlayPause() {
                if (this.isPlaying) {
                    this.pause();
                } else {
                    this.play();
                }
            }

            replay() {
                this.video.currentTime = 0;
                this.play();
            }

            seek(e) {
                const rect = this.progressContainer.getBoundingClientRect();
                const clickX = e.clientX - rect.left;
                const width = rect.width;
                const percentage = clickX / width;
                this.video.currentTime = percentage * this.video.duration;
            }

            updateProgress() {
                if (this.video.duration) {
                    const percentage = (this.video.currentTime / this.video.duration) * 100;
                    this.progressBar.style.width = percentage + '%';
                }
            }

            onVideoEnd() {
                this.isPlaying = false;
                this.thumbnail.classList.remove('hidden_345_yt67_oiu89__er45MAINCARD_x');
                this.playPauseBtn.textContent = '▶';
                this.progressBar.style.width = '0%';
                this.video.currentTime = 0;
            }
        }

        // Initialize the video card
        document.addEventListener('DOMContentLoaded', () => {
            new VideoCard_345_yt67_oiu89__er45MAINCARD_x('videoCard_345_yt67_oiu89__er45MAINCARD_x');
        });

        // Function to create additional video cards dynamically
        function createVideoCard_345_yt67_oiu89__er45MAINCARD_x(containerId, videoSrc, thumbnailText = 'Click to Play') {
            const container = document.getElementById(containerId);
            if (!container) return;

            const uniqueId = 'videoCard_' + Math.random().toString(36).substr(2, 9);
            
            const cardHTML = `
                <div class="video-card_345_yt67_oiu89__er45MAINCARD_x" id="${uniqueId}">
                    <video 
                        class="video-element_345_yt67_oiu89__er45MAINCARD_x"
                        src="${videoSrc}"
                        preload="metadata"
                    ></video>
                    
                    <div class="thumbnail_345_yt67_oiu89__er45MAINCARD_x">
                        <div class="play-icon_345_yt67_oiu89__er45MAINCARD_x">
                            ▶
                        </div>
                    </div>
                    
                    <div class="controls_345_yt67_oiu89__er45MAINCARD_x">
                        <button class="control-btn_345_yt67_oiu89__er45MAINCARD_x" data-action="playPause">
                            ▶
                        </button>
                        <button class="control-btn_345_yt67_oiu89__er45MAINCARD_x" data-action="replay">
                            ↻
                        </button>
                    </div>
                    
                    <div class="progress-container_345_yt67_oiu89__er45MAINCARD_x">
                        <div class="progress-bar_345_yt67_oiu89__er45MAINCARD_x"></div>
                    </div>
                </div>
            `;
            
            container.innerHTML = cardHTML;
            new VideoCard_345_yt67_oiu89__er45MAINCARD_x(uniqueId);
        }



















//         //scroll viewport
//         (function() {
//   let isScrolling = false;
//   let scrollTimeout;
//   let wheelListener, touchStartListener, touchEndListener, keyListener;
  
//   // Check if device is mobile (screen width < 768px)
//   function isMobile() {
//     return window.innerWidth < 768;
//   }
  
//   function snapToSection(direction) {
//     if (isScrolling) return;
    
//     const viewportHeight = window.innerHeight;
//     const currentScroll = window.scrollY;
//     const currentSection = Math.round(currentScroll / viewportHeight);
    
//     let targetSection;
//     if (direction > 0) {
//       // Scroll down
//       targetSection = currentSection + 1;
//     } else {
//       // Scroll up
//       targetSection = currentSection - 1;
//     }
    
//     // Clamp to valid range
//     const maxSection = Math.floor(document.body.scrollHeight / viewportHeight);
//     targetSection = Math.max(0, Math.min(targetSection, maxSection));
    
//     const targetScroll = targetSection * viewportHeight;
    
//     isScrolling = true;
    
//     window.scrollTo({
//       top: targetScroll,
//       behavior: 'smooth'
//     });
    
//     // Reset flag after animation
//     clearTimeout(scrollTimeout);
//     scrollTimeout = setTimeout(() => {
//       isScrolling = false;
//     }, 600);
//   }
  
//   // Event handlers
//   function handleWheel(e) {
//     e.preventDefault();
//     snapToSection(e.deltaY);
//   }
  
//   let touchStartY = 0;
//   let touchEndY = 0;
  
//   function handleTouchStart(e) {
//     touchStartY = e.touches[0].clientY;
//   }
  
//   function handleTouchEnd(e) {
//     touchEndY = e.changedTouches[0].clientY;
//     const diff = touchStartY - touchEndY;
    
//     if (Math.abs(diff) > 50) { // Minimum swipe distance
//       snapToSection(diff);
//     }
//   }
  
//   function handleKeydown(e) {
//     if (e.key === 'ArrowDown' || e.key === 'PageDown') {
//       e.preventDefault();
//       snapToSection(1);
//     } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
//       e.preventDefault();
//       snapToSection(-1);
//     }
//   }
  
//   // Add event listeners for desktop
//   function addDesktopListeners() {
//     wheelListener = handleWheel;
//     keyListener = handleKeydown;
    
//     window.addEventListener('wheel', wheelListener, { passive: false });
//     window.addEventListener('keydown', keyListener);
//   }
  
//   // Remove event listeners
//   function removeListeners() {
//     if (wheelListener) {
//       window.removeEventListener('wheel', wheelListener);
//       wheelListener = null;
//     }
//     if (touchStartListener) {
//       window.removeEventListener('touchstart', touchStartListener);
//       touchStartListener = null;
//     }
//     if (touchEndListener) {
//       window.removeEventListener('touchend', touchEndListener);
//       touchEndListener = null;
//     }
//     if (keyListener) {
//       window.removeEventListener('keydown', keyListener);
//       keyListener = null;
//     }
//   }
  
//   // Initialize based on screen size
//   function initializeScrollBehavior() {
//     // Remove existing listeners first
//     removeListeners();
    
//     if (!isMobile()) {
//       // Desktop: Enable snap scrolling
//       addDesktopListeners();
//     }
//     // Mobile: Do nothing, allow normal scrolling
//   }
  
//   // Initialize on load
//   initializeScrollBehavior();
  
//   // Re-initialize on window resize
//   window.addEventListener('resize', initializeScrollBehavior);
  
// })();



















  function scrollToNextSection() {
            // Get the viewport height
            const viewportHeight = window.innerHeight;
            
            // Scroll down by one full viewport height from current position
            window.scrollBy({
                top: viewportHeight,
                behavior: 'smooth'
            });
        }













         class TextWheel_56yhj7894hfufu4894rfhf {
            constructor() {
                this.wheel = document.getElementById('textWheel_56yhj7894hfufu4894rfhf');
                this.textItems = this.wheel.querySelectorAll('.text-item_56yhj7894hfufu4894rfhf');
                this.radius = 320;
                this.wheelRotation = 0;
                this.rotationSpeed = 0.2; // degrees per frame
                
                this.init();
                this.animate();
            }

            init() {
                const angleStep = 360 / this.textItems.length;
                
                this.textItems.forEach((item, index) => {
                    const angle = index * angleStep;
                    item.dataset.baseAngle = angle;
                    this.updateTextPosition(item, angle);
                });
            }

            updateTextPosition(item, spokeAngle) {
                // Calculate spoke position
                const spokeRadians = (spokeAngle * Math.PI) / 180;
                const x = Math.cos(spokeRadians) * this.radius;
                const y = Math.sin(spokeRadians) * this.radius;
                
                // The text rotation should be the sum of wheel rotation and spoke angle
                // This creates the realistic wheel effect where text rotates as spokes
                const textRotation = this.wheelRotation + spokeAngle;
                
                item.style.transform = `translate(${x}px, ${y}px) rotate(${textRotation}deg)`;
            }

            animate() {
                // Increment wheel rotation
                this.wheelRotation += this.rotationSpeed;
                
                // Update all text positions
                this.textItems.forEach((item, index) => {
                    const baseAngle = parseFloat(item.dataset.baseAngle);
                    const currentSpokeAngle = baseAngle + this.wheelRotation;
                    this.updateTextPosition(item, currentSpokeAngle);
                });
                
                requestAnimationFrame(() => this.animate());
            }
        }

        // Initialize the wheel when DOM is loaded
        document.addEventListener('DOMContentLoaded', () => {
            new TextWheel_56yhj7894hfufu4894rfhf();
        });