export function initVideos(root = document, aethos = window.aethos) {
	const videoSections = root.querySelectorAll('[aethos-video="enabled"]');

	videoSections.forEach((section) => {
		const vimeoContainer = section.querySelector(".video-cover");

		if (!vimeoContainer) return;

		const vimeoId = section.getAttribute("aethos-vimeo-id");
		if (!vimeoId) return;

		const imgs = section.querySelectorAll(".img-cover"); // Fallback/thumbnail images

		let player; // Declare player for reuse
		let isInView = false;
		let hasPlayed = false;

		// Play scheduling helper (in-view guard)
		const schedulePlay = (callback) => {
			if (!isInView) return;
			callback();
		};

		// Debounce helper
		let debounceTimer;
		const debounce = (callback, delay = 300) => {
			clearTimeout(debounceTimer);
			debounceTimer = setTimeout(callback, delay);
		};

		const vimeoInnerContainer = document.createElement("div");
		vimeoInnerContainer.classList.add("video-cover");
		vimeoContainer.append(vimeoInnerContainer);
		gsap.set(vimeoInnerContainer, { opacity: 0 }); // Hide container at first
		vimeoContainer.classList.remove("video-cover"); // roundabout route to avoid having to replace all video-cover elements in WF - if we don't do this then the clever Vimeo covering CSS doesn't work for the inner container

		ScrollTrigger.create({
			trigger: section,
			start: "top 90%",
			end: "bottom 10%",
			onEnter: () => {
				isInView = true;
				if (!player) {
					debounce(() => {
						player = initVimeo(vimeoInnerContainer, vimeoId, imgs, schedulePlay, () => {
							hasPlayed = true;
						});
					});
				} else {
					debounce(() => {
						if (!isInView) return;
						if (hasPlayed) {
							player.play().catch((error) => {
								console.error(`Error resuming video ${vimeoId}:`, error);
							});
							return;
						}
						schedulePlay(() => {
							player.play().catch((error) => {
								console.error(`Error resuming video ${vimeoId}:`, error);
							});
						});
					});
				}
			},
			onLeave: () => {
				isInView = false;
				if (player) {
					debounce(() => {
						player.pause().catch((error) => {
							console.error(`Error pausing video ${vimeoId}:`, error);
						});
					});
				}
			},
			onEnterBack: () => {
				isInView = true;
				if (!player) {
					debounce(() => {
						player = initVimeo(vimeoInnerContainer, vimeoId, imgs, schedulePlay, () => {
							hasPlayed = true;
						});
					});
					return;
				}
				debounce(() => {
					if (!isInView) return;
					if (hasPlayed) {
						player.play().catch((error) => {
							console.error(`Error resuming video ${vimeoId}:`, error);
						});
						return;
					}
					schedulePlay(() => {
						player.play().catch((error) => {
							console.error(`Error resuming video ${vimeoId}:`, error);
						});
					});
				});
			},
			onLeaveBack: () => {
				isInView = false;
				if (player) {
					debounce(() => {
						player.pause().catch((error) => {
							console.error(`Error pausing video ${vimeoId}:`, error);
						});
					});
				}
			},
		});
	});

	function initVimeo(vimeoInnerContainer, vimeoId, imgs, schedulePlay, onFirstPlay) {
		if (typeof window.Vimeo?.Player !== 'function') return;
		const options = {
			id: vimeoId,
			byline: false,
			title: false,
			muted: true,
			controls: false,
			autoplay: false,
			loop: true,
			background: true,
			responsive: true,
		};

		const player = new Vimeo.Player(vimeoInnerContainer, options);

		player.on("loaded", function () {
			// Attempt to play the video (optionally delayed)
			schedulePlay(() => {
				player.play().catch((error) => {
					console.error(`Error playing video ${vimeoId}:`, error);
				});
			});

			// Transition from image to video

			gsap.to(vimeoInnerContainer, { opacity: 1, duration: 2 });
		});

		player.on("play", function () {
			onFirstPlay?.();
			aethos.log(`Video ${vimeoId} is playing.`);
		});

		player.on("pause", function () {
			aethos.log(`Video ${vimeoId} is paused.`);
		});

		player.on("error", function (error) {
			switch (error.name) {
				case "TypeError":
					console.error("Type error:", error);
					break;
				case "PasswordError":
					console.error("Password error:", error);
					break;
				case "PrivacyError":
					console.error("Privacy error:", error);
					break;
				default:
					console.error("An unknown error occurred:", error);
					break;
			}
		});

		return player; // Return the player object for later use
	}
}
