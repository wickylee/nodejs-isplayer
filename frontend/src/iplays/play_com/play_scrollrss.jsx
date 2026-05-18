import React, { Component } from "react";
import $ from "jquery";
import {appHelper} from "../../lib/apphelper";;
import axios from "axios";

axios.defaults.xsrfCookieName = "csrftoken";
axios.defaults.xsrfHeaderName = "X-CSRFToken";

class PlayScrollRss extends Component {
  constructor(props) {
    super(props);
    this.state = {
      top: "0px",
      scrollText: "",
      scrollDuration: 0,
      animate: false,
      // speed in pixels per second for scrolling
      speed: this.props.scrollMsgsStyle.scrollingSpeed || 100,
    };
    this.animation = null;
    this.reloadRssInterval = null;
    this.containerRef = React.createRef();
    this.itemRef = React.createRef();
  }

  componentDidMount() {
    this.setState({top: this.props.scrollMsgsStyle.padding});
    console.log("Scroll speed", this.state.speed);
    if ( this.props.rssFeed ) {
        this.loadRssFeedData(this.props.rssFeed);
        //set reload rss feed
        this.reloadRssInterval = setInterval(()=>this.reloadRssFeed(), 1000*60*30);
    } else {
      this.setState({ scrollText: this.props.content }, () => this.startCssScroll());
    } 
  }

  loadRssFeedData = (rssFeed) => {
    axios
      .post(`/api/mediasource/readrss/`, 
          { rssUrl: rssFeed },
          {
            headers: {
              Authorization: ``,
            }
          })
      .then(res => {
          // console.log(res.data);
          const gotRssFeed = res.data;
          let scrollMsgContent = "";
          if (Array.isArray(gotRssFeed)) {
              gotRssFeed.forEach(item => {
                let content = item.content || '';
                // remove <br>, <br/> and <br />
                content = content.replace(/<br\s*\/?>(?=\s*)/gi, ' ');
                // remove any remaining HTML tags
                content = content.replace(/<[^>]+>/g, '');
                // collapse multiple whitespace to single space
                content = content.replace(/\s+/g, ' ').trim();
                scrollMsgContent += `${content}     `;
              })
          } else {
            scrollMsgContent = "!!!Rss url not receive have any data !!!";
          }
          // set the cleaned text and start CSS-driven scrolling
          this.setState({ scrollText: scrollMsgContent }, () => this.startCssScroll());
          // setTimeout( () =>this.scrollingStart(scrollMsgContent, this.props.scrollMsgsStyle.scrollingSpeed), 100);

        })
        .catch(err => {
          console.log(appHelper.handleApiFailed(err));
        });
}

reloadRssFeed = () =>{
  // reload rss message: clear state and fetch anew
  this.setState({ scrollText: '', animate: false, scrollDuration: 0 });
  // reload rss message after short delay
  setTimeout(() => this.loadRssFeedData(this.props.rssFeed), 300);
}



fillMsgWord = (scrollMsgContent) =>{
  let scrollingMsg = $(`#scrollingMsg_${this.props.scrollingMsgId}`);

  scrollMsgContent.split(" ").forEach((word, index)=>{
     scrollingMsg.append($(`<div class="msg-word" style="top: ${this.state.top}; opacity: 0" ><span>${word}</span></div>`));
     scrollingMsg.append($(`<div class="msg-word" style="top: ${this.state.top}; opacity: 0" ><span>&nbsp;</span></div>`));
  });

  scrollingMsg.append($(`<div class="msg-word" style="top: ${this.state.top}, opacity: 0.01" ><span>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span></div>`));

  let msgWord_totalWidth = 0;
  const msgWords =  $(".msg-word");
  msgWords.each(function(index) {
      msgWord_totalWidth += $( this ).width();
  })

  return msgWord_totalWidth;
}

scrollingStart = (scrollMsgContent) =>{
  // console.log("scrollingStart");
  let scrollingMsg = $(`#scrollingMsg_${this.props.scrollingMsgId}`);
  scrollingMsg.empty();
  // scrollingMsg.css('opacity', '0');
  const scrollingMsgContainterWidth = scrollingMsg.parent().width();
  let totalWord_width = this.fillMsgWord(scrollMsgContent);
  while (totalWord_width < scrollingMsgContainterWidth) {
      totalWord_width = this.fillMsgWord(scrollMsgContent);
  }
  totalWord_width = this.fillMsgWord(scrollMsgContent);

  setTimeout(()=>{
    let msgChars =  $(".msg-word");
    const startOps = 200;
    let offsetX = 0;
    msgChars.each(function(index) {
        $( this ).css('left',  `${offsetX + startOps}px`);
        $( this ).css('opacity', '1');
        offsetX += $( this ).width();
    })

    this.animation = window.requestAnimationFrame(this.scrollingMove);
  }, 700);
}

scrollingMove = () =>{
  // console.log('scrollingRss');
  let msgWrds =  $(".msg-word");
  if (typeof(msgWrds) != "undefined") {
      msgWrds.each(function(index) {
          let left = appHelper.inputValueToNumber($( this ).css('left'));
          // console.log('left',  `${left - 1}px`);
          $( this ).css('left',  `${left - 1}px`);
      });

      if  (typeof(msgWrds.first().position()) != "undefined" ) {
          let mostLeft = appHelper.inputValueToNumber(msgWrds.first().css('left'))
          if ( mostLeft < 0 && Math.abs(mostLeft) > msgWrds.first().width()) {
              const mostRight = appHelper.inputValueToNumber(msgWrds.last().css('left')) + msgWrds.last().width();
              let firstWord = msgWrds.first();
              firstWord.css('left',  `${mostRight}px`);
              let scrollMsgs = $(`#scrollingMsg_${this.props.scrollingMsgId}`);
              firstWord.appendTo(scrollMsgs);
          }
      }
      this.animation = window.requestAnimationFrame(this.scrollingMove);
  } else {
    // clearInterval(this.scrollInterval);
    window.cancelAnimationFrame(this.animation);
	  this.animation = null;
  }

}
  componentWillUnmount() {
    window.cancelAnimationFrame(this.animation);
    this.animation = null;
    clearInterval(this.reloadRssInterval);
    this.reloadRssInterval = null;
  }

  startCssScroll = () => {
    // inject styles once
    if (!document.getElementById('icast-scrollrss-styles')) {
      const style = document.createElement('style');
      style.id = 'icast-scrollrss-styles';
      style.innerHTML = `
        .iscroll-wrapper{overflow:hidden;white-space:nowrap}
        .iscroll-track{display:inline-block;white-space:nowrap;will-change:transform}
        .iscroll-item{display:inline-block;padding-right:40px}
        @keyframes iscroll-left{from{transform:translateX(0)}to{transform:translateX(-50%)}}
      `;
      document.head.appendChild(style);
    }

    // measure and start animation
    setTimeout(()=>{
      const container = this.containerRef.current;
      const item = this.itemRef.current;
      if (!container || !item) return;

      const itemWidth = item.offsetWidth;
      const pxPerSec = Math.max(1, Number(this.state.speed) || 100); // scrolling speed in px/sec
      const duration = Math.max(8, itemWidth / pxPerSec);

      this.setState({ scrollDuration: duration, animate: true });
    }, 80);
  }

  render() {

    let scrollMsgsStyle = this.props.scrollMsgsStyle;
    let playScrollmsgsStyle = {
        borderRadius: scrollMsgsStyle.borderRadius,
        boxShadow: scrollMsgsStyle.boxShadow,
        }

    if (this.props.element) {
        scrollMsgsStyle = { ...scrollMsgsStyle, width: `${this.props.element.width}px`, height: `${this.props.element.height}px`};
    }

    return (
        <div className="play-scrollmsgs" style={playScrollmsgsStyle} >
          <div id={`scrollingMsg_${this.props.scrollingMsgId}`} style={scrollMsgsStyle} className="scrolling-content">
             <div ref={this.containerRef} className="iscroll-wrapper" style={{...scrollMsgsStyle, overflow: 'hidden'}}>
               <div className="iscroll-track" style={ this.state.animate ? { animation: `iscroll-left ${this.state.scrollDuration}s linear infinite` } : {} }>
                 <div className="iscroll-item" ref={this.itemRef}>{this.state.scrollText}</div>
                 <div className="iscroll-item">{this.state.scrollText}</div>
               </div>
             </div>
          </div>
      </div>
    );
  }
}
export default PlayScrollRss;
