import React, { Component } from "react";
// import ReactPlayer from "react-player";
import VideoPlayer from './videoplayer'
import {appHelper} from "../../lib/apphelper";;

class PlayVideo extends Component {
  state = {
    playerKey: 0,
    consecutiveFailures: 0,
    isReloadScheduled: false,
  };

  // handleOnReady = () => {
  //   console.log('OnReady');
  //   setTimeout(() => this.setState({ playing: true }), 100);
  // };

  // // destroy player on unmount
  // componentWillUnmount() {
  //     this.setState({ playing: false });
  // }

  handlePlaybackFailure = ({ reason, consecutiveFailures }) => {
    this.setState((prevState) => {
      const nextFailures =
        typeof consecutiveFailures === "number"
          ? consecutiveFailures
          : prevState.consecutiveFailures + 1;

      if (nextFailures >= 3) {
        if (!prevState.isReloadScheduled) {
          window.setTimeout(() => {
            window.location.reload();
          }, 900);
        }

        return {
          consecutiveFailures: nextFailures,
          isReloadScheduled: true,
        };
      }

      return {
        playerKey: prevState.playerKey + 1,
        consecutiveFailures: nextFailures,
      };
    });
  };

  handlePlaybackRecovered = () => {
    if (this.state.consecutiveFailures > 0 || this.state.isReloadScheduled) {
      this.setState({
        consecutiveFailures: 0,
        isReloadScheduled: false,
      });
    }
  };

  render() {
    const media = this.props.element.mediasource;
    let mStyle = { padding: "0px" };
    mStyle.width = `${this.props.element.width}px`;
    mStyle.height = `${this.props.element.height}px`;
    const type = appHelper.getExt(media.content);
    const videoJsOptions = {
      width: this.props.element.width,
      height: this.props.element.height,
      autoplay: true,
      muted: true,
      loop: true,
      playsinline: true,
      sources: [{
        src: `${media.content}`,
        type: `video/${type}`
      }]
    }
    return (
      <div className="play-video">
        <VideoPlayer
          key={`${media.content}-${this.state.playerKey}`}
          {...videoJsOptions}
          reloadOnFatal={false}
          maxRecoveryAttempts={3}
          onPlaybackFailure={this.handlePlaybackFailure}
          onPlaybackRecovered={this.handlePlaybackRecovered}
        />
        {/* <ReactPlayer
          ref={el => this._videoRef = el}
          muted={true} 
          url={media.content}
          loop={false}
          controls={false}
          width={this.props.element.width}
          height={this.props.element.height}
          className="react-player"
          onReady={this.handleOnReady}
          playing={this.state.playing}
        /> */}
      </div>
    );
  }
}

export default PlayVideo;
