import React, { Component } from "react";
import videojs from "video.js";

export default class VideoPlayer extends Component {
  constructor(props) {
    super(props);
    this.consecutiveFailures = 0;
    this.failureGuardMs = 1200;
    this.lastFailureAt = 0;
    this.endedGuardTimer = null;
    this.playRetryTimer = null;
    this.isUnmounting = false;
    this.boundHandlers = null;
  }

  componentDidMount() {
    const {
      onPlaybackFailure,
      onPlaybackRecovered,
      onPlaybackEnded,
      maxRecoveryAttempts,
      reloadOnFatal,
      ...playerOptions
    } = this.props;

    // Instantiate Video.js with player options only (exclude custom callbacks).
    this.player = videojs(this.videoNode, playerOptions, () => {
      this.ensureAutoplayStart();
    });

    this.bindPlayerEvents();
    this.ensureAutoplayStart();
  }

  ensureAutoplayStart = () => {
    if (!this.player || this.isUnmounting || this.player.isDisposed()) {
      return;
    }

    // Browser autoplay requires muted playback unless user has interacted.
    this.player.muted(this.props.muted !== false);

    try {
      const playPromise = this.player.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          // Ignore blocked promise; normal recovery handlers remain active.
        });
      }
    } catch (err) {
      // Ignore sync play errors; existing retry/error flow handles failures.
    }
  };

  bindPlayerEvents = () => {
    if (!this.player) {
      return;
    }

    this.boundHandlers = {
      onError: () => this.handlePlaybackFailure("error"),
      onStalled: () => this.handlePlaybackFailure("stalled"),
      onRecovered: () => this.handlePlaybackRecovered(),
      onEnded: () => this.handlePlaybackEnded(),
      onLoadedMeta: () => this.ensureAutoplayStart(),
    };

    this.player.on("loadedmetadata", this.boundHandlers.onLoadedMeta);
    this.player.on("error", this.boundHandlers.onError);
    this.player.on("stalled", this.boundHandlers.onStalled);
    this.player.on("loadedmetadata", this.boundHandlers.onRecovered);
    this.player.on("playing", this.boundHandlers.onRecovered);
    this.player.on("ended", this.boundHandlers.onEnded);
  };

  handlePlaybackFailure = (reason) => {
    if (!this.player || this.isUnmounting) {
      return;
    }

    const now = Date.now();
    if (now - this.lastFailureAt < this.failureGuardMs) {
      return;
    }

    this.lastFailureAt = now;
    this.consecutiveFailures += 1;

    if (typeof this.props.onPlaybackFailure === "function") {
      this.props.onPlaybackFailure({
        reason,
        consecutiveFailures: this.consecutiveFailures,
        error: this.player.error ? this.player.error() : null,
      });
    }

    const maxAttempts = Number(this.props.maxRecoveryAttempts || 3);
    const shouldReload = this.props.reloadOnFatal !== false;

    if (shouldReload && this.consecutiveFailures >= maxAttempts) {
      window.setTimeout(() => {
        if (!this.isUnmounting) {
          window.location.reload();
        }
      }, 700);
      return;
    }

    if (this.playRetryTimer) {
      window.clearTimeout(this.playRetryTimer);
    }

    // Attempt local self-heal while parent decides whether to remount.
    this.playRetryTimer = window.setTimeout(() => {
      if (!this.player || this.isUnmounting || this.player.isDisposed()) {
        return;
      }

      try {
        this.player.load();
        const playPromise = this.player.play();
        if (playPromise && typeof playPromise.catch === "function") {
          playPromise.catch(() => {
            // Ignore promise rejection here; event listeners drive retry flow.
          });
        }
      } catch (err) {
        // Ignore sync errors; error/stalled listeners will continue recovery flow.
      }
    }, 400);
  };

  handlePlaybackRecovered = () => {
    if (this.consecutiveFailures > 0) {
      this.consecutiveFailures = 0;
      if (typeof this.props.onPlaybackRecovered === "function") {
        this.props.onPlaybackRecovered();
      }
    }
  };

  handlePlaybackEnded = () => {
    if (typeof this.props.onPlaybackEnded === "function") {
      this.props.onPlaybackEnded();
    }

    if (this.endedGuardTimer) {
      window.clearTimeout(this.endedGuardTimer);
    }

    // If loop is enabled but playback remains ended, treat as a stopped state.
    this.endedGuardTimer = window.setTimeout(() => {
      if (!this.player || this.isUnmounting || this.player.isDisposed()) {
        return;
      }

      if (this.player.loop() && this.player.ended()) {
        this.handlePlaybackFailure("ended_stuck");
      }
    }, 1500);
  };

  teardownPlayerEvents = () => {
    if (!this.player || !this.boundHandlers) {
      return;
    }

    this.player.off("loadedmetadata", this.boundHandlers.onLoadedMeta);
    this.player.off("error", this.boundHandlers.onError);
    this.player.off("stalled", this.boundHandlers.onStalled);
    this.player.off("loadedmetadata", this.boundHandlers.onRecovered);
    this.player.off("playing", this.boundHandlers.onRecovered);
    this.player.off("ended", this.boundHandlers.onEnded);
    this.boundHandlers = null;
  };

  clearTimers = () => {
    if (this.endedGuardTimer) {
      window.clearTimeout(this.endedGuardTimer);
      this.endedGuardTimer = null;
    }

    if (this.playRetryTimer) {
      window.clearTimeout(this.playRetryTimer);
      this.playRetryTimer = null;
    }
  };

  // Destroy player on unmount.
  componentWillUnmount() {
    this.isUnmounting = true;
    this.clearTimers();
    this.teardownPlayerEvents();

    if (this.player) {
      this.player.dispose();
      this.player = null;
    }
  }

  render() {
    return (
      <div data-vjs-player>
        <video
          ref={(node) => (this.videoNode = node)}
          autoPlay={this.props.autoplay !== false}
          preload="auto"
          muted={this.props.muted !== false}
          loop={this.props.loop !== false}
          playsInline={this.props.playsinline !== false}
          className="video-js"
        />
      </div>
    );
  }
}
