export const getAiScript = (enabled) => `
(function() {
    window.smmWarmUpEnabled = ${enabled};
    if (window.smmWarmUpEnabled && !window.smmBotRunning) {
        window.smmBotRunning = true;

        // === 🧠 BRAIN: MOOD & STATE ===
        const MOODS = ['lazy', 'normal', 'obsessed', 'hyper'];
        const CURRENT_MOOD = MOODS[Math.floor(Math.random() * MOODS.length)];
        
        console.log('[SMM Bot] 🧠 Session Mood:', CURRENT_MOOD);

        const STATE = { 
            lastLikeTime: 0, 
            inStory: false, 
            storyStartTime: 0,
            inReels: false,
            lastNotificationCheck: 0,
            lastExploreVisit: 0,
            lastReelsVisit: 0,
            lastCoffeeBreak: 0,
            lastProfileVisit: 0,
            lastMessageCheck: 0,
            sessionStartTime: Date.now(),
            actionsThisSession: 0,
            mood: CURRENT_MOOD,
            lastAction: 'start'
        };
        
        // Modifiers based on Mood
        const TIME_MODIFIER = CURRENT_MOOD === 'lazy' ? 1.5 : (CURRENT_MOOD === 'hyper' ? 0.6 : 1);
        const COUNT_MODIFIER = CURRENT_MOOD === 'obsessed' ? 2 : (CURRENT_MOOD === 'lazy' ? 0.5 : 1);
        
        const sleep = (ms) => new Promise(r => setTimeout(r, ms * TIME_MODIFIER));
        const prob = (p) => Math.random() < p;
        const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
        
        // Human-like wait with random range
        const wait = (min, max) => new Promise(resolve => {
            const jitter = Math.random() * 500; 
            setTimeout(resolve, (Math.floor(Math.random() * (max - min + 1) + min + jitter)) * TIME_MODIFIER);
        });

        // === 🕹️ ACTIONS ===

        // 1. HUMAN SCROLL (Variable)
        async function humanScroll() {
            const distance = randInt(300, 900);
            if (prob(0.15)) { // Re-read / Scroll Up
                window.scrollBy({ top: -randInt(100, 300), behavior: 'smooth' });
                await wait(500, 1500);
            }
            window.scrollBy({ top: distance, behavior: 'smooth' });
            if (prob(0.05)) { // Micro-adjust
                await wait(200, 500);
                window.scrollBy({ top: randInt(-50, 50), behavior: 'smooth' });
            }
        }
        
        async function microHesitate() {
            await wait(300, 800);
        }

        // 2. SAFE MESSAGE PEEK (No Clicking Chats)
        async function checkMessages() {
            if (Date.now() - STATE.lastMessageCheck < 300000) return false; // 5 min cooldown
            
            // Find DM Icon
            const dmBtn = document.querySelector('a[href*="/direct/inbox/"]') || 
                         document.querySelector('svg[aria-label="Messenger"]')?.closest('a') ||
                         document.querySelector('svg[aria-label="Direct"]')?.closest('a');
                         
            if (!dmBtn) return false;
            
            console.log('[SMM Bot] 📨 Peeking at Messages (Safe Mode)...');
            dmBtn.click();
            await wait(3000, 5000);
            
            // Scroll the message list just to look
            const list = document.querySelector('div[style*="overflow"]') || document.body;
            const lookDepth = randInt(1, 4);
            
            for (let i = 0; i < lookDepth; i++) {
                console.log('[SMM Bot] 👀 Scanning DM list...');
                list.scrollBy({ top: randInt(100, 300), behavior: 'smooth' });
                await wait(1500, 3000);
            }
            
            // Randomly scroll back up
            if (prob(0.5)) {
                list.scrollTo({ top: 0, behavior: 'smooth' });
                await wait(1000, 2000);
            }
            
            console.log('[SMM Bot] 🔙 Leaving DMs (No clicks)...');
            const homeBtn = document.querySelector('a[href="/"]');
            if (homeBtn) homeBtn.click();
            else window.history.back();
            
            STATE.lastMessageCheck = Date.now();
            await wait(2000, 4000);
            return true;
        }

        // 3. ADVANCED PROFILE VISIT (Rich Interaction)
        async function visitProfileAndInteract() {
            if (Date.now() - STATE.lastProfileVisit < 300000) return false;
            
            console.log('[SMM Bot] 👤 Visiting Own Profile (Audit)...');
            // Look for the Profile Tab icon
            const profileTab = document.querySelector('svg[aria-label="Profile"]')?.closest('a') || 
                              document.querySelectorAll('a[href*="/"] img[alt*="profile"]')[0]?.closest('a');

            if (profileTab) {
                profileTab.click();
            } else {
                console.log('[SMM Bot] Profile link not found.');
                return false;
            }

            await wait(3000, 5000);
            
            // Scroll Depth (Variable)
            const depth = prob(0.3) ? 1 : randInt(2, 6); // 30% chance to just peek, 70% deep scroll
            console.log('[SMM Bot] 📜 Profile Scroll Depth:', depth);
            
            for (let i = 0; i < depth; i++) {
                humanScroll();
                await wait(2000, 4000);
            }
            
            // Maybe click a post?
            if (prob(0.6)) { // 60% chance to click a post
                const posts = document.querySelectorAll('article a[href*="/p/"], div._aagw a');
                if (posts.length > 0) {
                    // Randomize Selection: First few OR deep down
                    const pickIndex = prob(0.7) ? randInt(0, Math.min(5, posts.length-1)) : randInt(0, posts.length-1);
                    const post = posts[pickIndex];
                    
                    console.log('[SMM Bot] 📸 Clicking post index ' + pickIndex);
                    microHesitate();
                    post.click();
                    await wait(3000, 8000);
                    
                    // Inside Post View:
                    
                    // 1. Read Caption Logic ("Upar ka padhna")
                    if (prob(0.5)) {
                        console.log('[SMM Bot] 📖 Reading Caption...');
                        const dialog = document.querySelector('div[role="dialog"] ul') || document.body;
                        dialog.scrollBy({ top: randInt(50, 150), behavior: 'smooth' }); // Scroll a bit to read
                        await wait(2000, 4000);
                    }

                    // 2. Carousel Logic ("Agar carousel hai toh...")
                    const nextBtn = document.querySelector('button[aria-label="Next"]');
                    if (nextBtn && prob(0.7)) {
                         const slides = randInt(1, 4);
                         console.log('[SMM Bot] 🖼️ Viewing Carousel Slides:', slides);
                         for(let k=0; k<slides; k++) {
                             const n = document.querySelector('button[aria-label="Next"]');
                             if(n) { n.click(); await wait(2000, 4000); }
                         }
                    }

                    // 3. Scroll Comments
                    if (prob(0.4)) {
                        const dialog = document.querySelector('div[role="dialog"] ul') || document.body;
                        dialog.scrollBy({ top: randInt(200, 500), behavior: 'smooth' });
                        await wait(2000, 4000);
                    }

                    // Close
                    const closeBtn = document.querySelector('svg[aria-label="Close"]')?.closest('div[role="button"]') ||
                                   document.querySelector('svg[aria-label="Close"]')?.closest('button');
                    if (closeBtn) closeBtn.click();
                    else document.dispatchEvent(new KeyboardEvent('keydown', {'key':'Escape', 'bubbles':true}));
                }
            } else {
                console.log('[SMM Bot] Only scrolling profile today.');
            }
            
            await wait(2000, 3000);
            // Home
            const homeBtn = document.querySelector('a[href="/"]');
            if (homeBtn) homeBtn.click();
            STATE.lastProfileVisit = Date.now();
            return true;
        }

        // 4. ADVANCED STORIES (Skip & Next User)
        async function watchStories() {
            const storyBar = document.querySelector('div[role="button"] canvas') || document.querySelector('ul li canvas');
            if (!storyBar) return false;
            
            console.log('[SMM Bot] 📺 Watching Stories...');
            const btn = storyBar.closest('button') || storyBar.closest('a');
            if (btn) btn.click();
            else return false;
            
            STATE.inStory = true;
            STATE.storyStartTime = Date.now();
            
            // How many users to watch?
            const userCount = randInt(1, 5) * COUNT_MODIFIER;
            
            for (let u = 0; u < userCount; u++) {
                // How many stories of THIS user?
                const storiesThisUser = prob(0.3) ? 1 : randInt(2, 6); // 30% chance to skip fast
                console.log(\`[SMM Bot] Story User \${u+1}: Watching max \${storiesThisUser} slides\`);
                
                for (let s = 0; s < storiesThisUser; s++) {
                    await wait(3000, 8000);
                    
                    // Check if story closed itself
                    if (!document.querySelector('svg[aria-label="Close"]') && !document.querySelector('svg[aria-label="Story"]')) {
                        STATE.inStory = false; return true;
                    }
                    
                    // Click "Next" (Right side of screen)
                    // We simulate tap on right 30% of screen
                    if (s < storiesThisUser - 1) {
                        const nextBtn = document.querySelector('button[aria-label="Next"]');
                        if (nextBtn) nextBtn.click();
                        else {
                            // Fallback: Keyboard
                             document.dispatchEvent(new KeyboardEvent('keydown', {'key': 'ArrowRight', 'bubbles': true}));
                        }
                    }
                }
                
                // Move to Next User (Swipe / Arrow Down / Click Next User)
                /* Note: Instagram auto-advances, but we can force next user */
                console.log('[SMM Bot] ⏭️ Skipping to next user...');
                // Usually just waiting handles it, but we can use ArrowRight if we are done with this user's stack
            }
            
            // Exit
            const closeBtn = document.querySelector('svg[aria-label="Close"]')?.closest('div[role="button"]');
            if (closeBtn) closeBtn.click();
            STATE.inStory = false;
            return true;
        }

        // 5. EXPLORE (Variable Intensity)
        async function exploreTimePass() {
            if (Date.now() - STATE.lastExploreVisit < 300000) return false;
            
            const exploreBtn = document.querySelector('a[href="/explore/"]');
            if (!exploreBtn) return false;
            
            exploreBtn.click();
            console.log('[SMM Bot] 🌍 Exploring (Mood: ' + CURRENT_MOOD + ')...');
            await wait(3000, 5000);
            
            // Session Length based on Mood
            const postsToView = CURRENT_MOOD === 'lazy' ? randInt(1, 2) : randInt(3, 10);
            
            for (let i = 0; i < postsToView; i++) {
                // Scroll Grid
                humanScroll();
                await wait(2000, 5000);
                
                if (prob(0.4)) { // 40% chance to click a post
                    const imgs = document.querySelectorAll('a[href*="/p/"]');
                    if (imgs.length) {
                        const img = imgs[randInt(0, imgs.length-1)];
                        img.click();
                        await wait(4000, 8000);
                        
                        // CAROUSEL HANDLING
                        const nextSlide = document.querySelector('button[aria-label="Next"]');
                        if (nextSlide && prob(0.7)) {
                            const slides = randInt(1, 4);
                            for(let k=0; k<slides; k++) {
                                const n = document.querySelector('button[aria-label="Next"]');
                                if(n) { n.click(); await wait(2000, 4000); }
                            }
                        }
                        
                        // Close
                        document.dispatchEvent(new KeyboardEvent('keydown', {'key':'Escape', 'bubbles':true}));
                        await wait(1000, 2000);
                    }
                }
            }
            
            // Home
            const home = document.querySelector('a[href="/"]');
            if (home) home.click();
            STATE.lastExploreVisit = Date.now();
            return true;
        }

        // 6. NOTIFICATIONS (Variable Scroll)
        async function checkNotifications() {
            if (Date.now() - STATE.lastNotificationCheck < 150000) return false;
            
            const heart = document.querySelector('a[href*="/notifications"]') || document.querySelector('svg[aria-label="Notifications"]')?.closest('a');
            if (!heart) return false;
            
            heart.click();
            console.log('[SMM Bot] ❤️ Checking Notifications...');
            await wait(2000, 4000);
            
            // Variable Scroll Depth
            const depth = prob(0.5) ? 1 : randInt(2, 8);
            const box = document.querySelector('div[role="dialog"] div[style*="overflow"]') || document.body;
            
            for (let i = 0; i < depth; i++) {
                box.scrollBy({ top: randInt(200, 500), behavior: 'smooth' });
                await wait(1000, 2500);
            }
            
            // Home
            const home = document.querySelector('a[href="/"]');
            if (home) home.click();
            STATE.lastNotificationCheck = Date.now();
            return true;
        }

        // === 🤖 MAIN LOOP with CHAOS ROUTER ===
        async function chaoticWander() {
            // Weighted Randomness based on Mood
            let weights = { feed: 0.4, stories: 0.2, explore: 0.15, reels: 0.15, profile: 0.05, messages: 0.05, notify: 0.05 };
            
            if (CURRENT_MOOD === 'lazy') {
                weights = { feed: 0.6, stories: 0.3, reels: 0.1, explore: 0, profile: 0, messages: 0, notify: 0 };
            } else if (CURRENT_MOOD === 'hyper') {
                weights = { explore: 0.3, reels: 0.3, stories: 0.2, feed: 0.1, profile: 0.05, messages: 0.05 };
            }

            const rand = Math.random();
            let sum = 0;
            let action = 'feed';
            for (const [k, v] of Object.entries(weights)) {
                sum += v;
                if (rand < sum) { action = k; break; }
            }
            
            // Prevent immediate repetition of non-feed actions
             if (action === STATE.lastAction && action !== 'feed') {
                action = 'feed';
            }
            STATE.lastAction = action;

            console.log(\`[SMM Bot] 🎲 Next Action: \${action}\`);
            
            if (action === 'feed') {
                console.log('[SMM Bot] 📜 Browsing Feed...');
                await humanScroll();
                await wait(3000, 6000);
                
                // Randomly Like
                if (prob(0.20) && Date.now() - STATE.lastLikeTime > 120000) {
                     const likes = Array.from(document.querySelectorAll('svg[aria-label="Like"]'));
                     const visible = likes.filter(l => {
                         const r = l.getBoundingClientRect();
                         return r.top > 100 && r.top < window.innerHeight - 100;
                     });
                     
                     if (visible.length > 0 && prob(0.6)) {
                         const btn = visible[0].closest('button');
                         if (btn) {
                             await microHesitate();
                             btn.click();
                             STATE.lastLikeTime = Date.now();
                             console.log('[SMM Bot] ❤️ Liked Feed Post');
                             await wait(1000, 2000);
                         }
                     }
                }
                
                // Randomly Expand Caption
                if (prob(0.15)) {
                    const mores = Array.from(document.querySelectorAll('span')).filter(s => s.innerText === 'more');
                    if (mores.length && prob(0.5)) {
                         mores[0].click();
                         await wait(2000, 4000);
                    }
                }
                
                // Randomly Carousel Slide in Feed
                 const nextSlide = document.querySelector('article button[aria-label="Next"]');
                 if (nextSlide && prob(0.3)) {
                      const slides = randInt(1, 3);
                      for(let k=0; k<slides; k++) {
                          const n = document.querySelector('article button[aria-label="Next"]');
                          if(n) { n.click(); await wait(2000, 3000); }
                      }
                 }

            } else if (action === 'explore') await exploreTimePass();
            else if (action === 'stories') await watchStories();
            else if (action === 'profile') await visitProfileAndInteract();
            else if (action === 'messages') await checkMessages();
            else if (action === 'notify') await checkNotifications();
            // Reels handled separately/simpler
        }

        async function botLoop() {
            if (!window.smmWarmUpEnabled) { window.smmBotRunning = false; return; }
            
            STATE.actionsThisSession++;
            
            try {
                await chaoticWander();
            } catch (e) { console.error(e); }
            
            // CHAOS DELAY
            const nextRun = randInt(5000, 15000) * TIME_MODIFIER;
            setTimeout(botLoop, nextRun);
        }
        
        botLoop();
    }
})();
`;
