// ==UserScript==
// @name         Agma.io Auto Shield
// @namespace    http://tampermonkey.net/
// @version      1.0
// @description  Automatically activates shield in Agma.io when none are active
// @author       Shark
// @match        *://agma.io/*
// @grant        none
// @run-at       document-start
// ==/UserScript==

(function() {
    'use strict';

    // Configuration
    const SHIELD_ANIMATION_IDS = [23, 24, 25, 26];
    const SHIELD_PACKET_ID = 14;

    // State tracking
    let isShieldActive = false;
    let originalWebSocketSend = null;

    // Monitor animations to detect shield state
    function hookAnimations() {
        const originalPlayAnimation = window.playAnimation;
        
        window.playAnimation = function(animationId) {
            // Check if shield is animation
            if (SHIELD_ANIMATION_IDS.includes(animationId)) {
                isShieldActive = true;
                
                // Set timeout 
                setTimeout(() => {
                    isShieldActive = false;
                }, 5000); // 5 Seconds 
            }
            
            return originalPlayAnimation.apply(this, arguments);
        };
    }

    // Hook WebSocket
    function hookWebSocket() {
        const WebSocketProxy = new Proxy(WebSocket, {
            construct: function(target, args) {
                const ws = new target(...args);
                
                originalWebSocketSend = ws.send.bind(ws);
                
                ws.send = function(data) {
                    // Parse the packet
                    const packet = String(data).split(',');
                    
                    // If packet, update state
                    if (packet[0] == SHIELD_PACKET_ID) {
                        isShieldActive = true;
                        
                        // Set timeout to mark shield as inactive after duration
                        setTimeout(() => {
                            isShieldActive = false;
                        }, 5000);
                    }
                    
                    return originalWebSocketSend.call(this, data);
                };
                
                return ws;
            }
        });
        
        window.WebSocket = WebSocketProxy;
    }

    // Activate shield if none is active
    function activateShieldIfNeeded() {
        if (!isShieldActive && window.connection && window.connection.readyState === WebSocket.OPEN) {
            originalWebSocketSend(SHIELD_PACKET_ID + ',');
            isShieldActive = true;
            
            // Set timeout to mark shield as inactive after duration
            setTimeout(() => {
                isShieldActive = false;
            }, 5000);
        }
    }

    // Event-based triggering
    function setupEventListeners() {
        // mouse movement
        document.addEventListener('mousemove', () => {
            requestAnimationFrame(activateShieldIfNeeded);
        });
        
        // key press
        document.addEventListener('keydown', () => {
            requestAnimationFrame(activateShieldIfNeeded);
        });
        
        // Periodic check 
        function delayedCheck() {
            activateShieldIfNeeded();
            setTimeout(delayedCheck, 1000); // once per second
        }
        setTimeout(delayedCheck, 1000);
    }

    // Main initialization
    function init() {
        hookAnimations();
        hookWebSocket();
        setupEventListeners();
        
        console.log('[Agma.io Auto Shield] Script loaded successfully');
    }

    // Wait for game to load
    if (window.playAnimation && window.WebSocket) {
        init();
    } else {
        const observer = new MutationObserver(() => {
            if (window.playAnimation && window.WebSocket) {
                observer.disconnect();
                init();
            }
        });
        
        observer.observe(document, {
            childList: true,
            subtree: true
        });
    }
})();
