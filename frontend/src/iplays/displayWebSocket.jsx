import axios from "axios";

class DisplayWebSocket {
  static instance = null;
  playerConfig = null;
  componentWillUnmount = false;
  tryReconnectInterval = null;
  callbacks = {};

  static getInstance() {
    if (!DisplayWebSocket.instance) {
      DisplayWebSocket.instance = new DisplayWebSocket();
    }
    return DisplayWebSocket.instance;
  }

  constructor() {
    this.socketRef = null;
  }

  setThisPlayer = (player) => {
    this.thisPlayer = player;
  };

  getOnLineStatus = () => {
    typeof navigator !== "undefined" && typeof navigator.onLine === "boolean"
      ? navigator.onLine
      : false;
  };

    // connect(playerConfig, webSocketServer) {
  connect(playerConfig) {
    this.playerConfig = playerConfig;
    const path = `${this.playerConfig.wserver}/ws/display/${this.playerConfig.display_id}/`;
    try {
      this.socketRef = new WebSocket(path);
      this.socketRef.onopen = () => {
        console.log("WebSocket open");
        clearInterval(this.tryReconnectInterval);
      };
      this.socketRef.onmessage = (e) => {
        // console.log("onmessage:", e.data);
        this.socketResponding(e.data);
      };
      this.socketRef.onerror = (e) => {
        console.log(e.message);
      };
      this.socketRef.onclose = () => {
        clearInterval(this.tryReconnectInterval);
        console.log("WebSocket closed let's reopen");
        if (!this.componentWillUnmount && !this.getOnLineStatus()) {
          this.tryReconnectInterval = setInterval(() => {
            console.log("In While loop trying to reconnect in 10 sec.");
            this.connect(this.playerConfig);
          }, 10 * 1000);
        }
      };
    } catch (error) {
      console.error(error);
      this.socketRef = null;
    }
  }

  disconnect() {
    this.socketRef.close();
  }

  unmountDisconnect() {
    try {
      this.componentWillUnmount = true;
      this.socketRef.close();
    } catch (err) {
      console.log("unmountDisconnect error:");
    }
  }

  socketResponding(data) {
    const parsedData = JSON.parse(data);
    console.log("WebSocket data:", parsedData);
    // const command = parsedData.command;
    if (parsedData.command === "player_actdo") {
      if (parsedData.socketData && parsedData.socketData.actDo) {
        // Handle different actDo commands
        if (parsedData.socketData.actDo == "askOnlive") {
          this.onlive_reply();
        }

        if (
          parsedData.socketData.playerIkey &&
          parsedData.socketData.playerIkey == this.playerConfig.name
        ) {
          const commandActDo = parsedData.socketData.actDo;
          switch (commandActDo) {
            case "askReboot":
              this.reboot_reply();
              break;
            case "askRestartBrowser":
              // this.restartBrowser_reply();
              if (this.callbacks["restartBrowserCallback"] === undefined) {
                console.log("restartBrowserCallback callback not defined");
              } else {
                // console.log("restartBrowserCallback callback defined");
                this.callbacks["restartBrowserCallback"](parsedData.socketData);
              }
              break;
            case "askSetShutdownTime":
              this.setShutdownTime_reply();
              break;
            // reply action for player storage control
            case "askPlayerStorageStatus":
              this.playerStorageStatus_reply();
              break;
            case "askPlayerDeleteFiles":
              this.playerDeleteFiles_reply(parsedData.socketData.deleteFiles);
              break;
            case "askScreenCapture":
              if (this.callbacks["captureScreenCallback"] === undefined) {
                console.log("captureContentScreen callback not defined");
              } else {
                // console.log("captureContentScreen callback defined");
                this.callbacks["captureScreenCallback"](parsedData.socketData);
              }
              break;
            default:
              return;
          }
        }
      }
    }

    return;
  }

  addCallbacks(captureScreenCallback, refreshBrowserCallback) {
    this.callbacks["captureScreenCallback"] = captureScreenCallback; // map to component captureScreenCallback
    this.callbacks["restartBrowserCallback"] = refreshBrowserCallback; // map to component refreshBrowserCallback
  }

  // WebSocket response functions
  onlive_reply = () => {
    console.log(`onlive reply on player ${this.playerConfig.player_name}(${this.playerConfig.name})`);
    const socketData = {
      command: "player_open_connected",
      socketData: {
        playerIKey: this.playerConfig.name,
        replyMsg: "onlive",
        publishtime: this.playerConfig.publish_at,
        shutdownTime: "00:00:00",
      },
    };
    console.log(`send publishtime ${JSON.stringify(socketData)}`);
    this.sendMessage(socketData);
  };

  reboot_reply = () => {
    console.log(`reboot reply and nothing to do`);
    const socketData = {
      command: "player_reply_display",
      socketData: {
        playerIKey: this.playerConfig.name,
        replyMsg: "playerReboot",
      },
    };
    this.sendMessage(socketData);
  };

  setShutdownTime_reply = () => {
    console.log(`setShutdownTime reply and nothing to do`);
    const socketData = {
      command: "player_reply_display",
      socketData: {
        playerIKey: this.playerConfig.name,
        replyMsg: "shutdownTimeUpdated",
        shutdownTime: "00:00:00",
      },
    };
    this.sendMessage(socketData);
  };

  playerStorageStatus_reply = () => {
    console.log(`playerStorageStatus reply`);
    axios
      .post(`/api/player/playerStorageStatus/`, {},
        {
          headers: {
            Authorization: ``,
          }
        })
      .then((res) => {
        console.log("res", res.data);
        //this.callbacks["updateDevLogCallback"]({ logMessage: res });
        const socketData = {
          command: "player_reply_display",
          socketData: {
            playerIKey: this.playerConfig.name,
            replyMsg: "playerStorageStatus",
            playerStorage: res.data.playerStorage,
            freeSpace: res.data.freeSpace,
            mediaSourceList: res.data.mediaSourceList,
          },
        };
        this.sendMessage(socketData);
      })
      .catch((err) => {
        console.log(`playerStorageStatus error: ${err}`);
      });
  };

  playerDeleteFiles_reply = (deleteFiles) => {
    console.log(`playerDeleteFiles reply`);
    axios
      .post(`/api/player/playerDeleteFiles/`, { deleteFiles: deleteFiles },
        {
          headers: {
            Authorization: ``,
          }
        })
      .then((res) => {
        console.log("res", res);
        const socketData = {
          command: "player_reply_display",
          socketData: {
            playerIKey: this.playerConfig.name,
            replyMsg: "playerStorageStatus",
            playerStorage: res.data.playerStorage,
            freeSpace: res.data.freeSpace,
            mediaSourceList: res.data.mediaSourceList,
          },
        };
        this.sendMessage(socketData);
      })
      .catch((err) => {
        console.log(`playerDeleteFiles error: ${err}`);
      });
  };

  sendMessage(data) {
    console.log("send", data);
    try {
      // console.log("send", JSON.stringify({ ...data }));
      this.socketRef.send(JSON.stringify({ ...data }));
    } catch (err) {
      console.log("sendMessage error:", err.message);
    }
  }

  state() {
    try {
      return this.socketRef.readyState;
    } catch (err) {
      console.log("state error:", err.message);
      return null;
    }
  }
}

const DisplayWebSocketInstance = DisplayWebSocket.getInstance();

export default DisplayWebSocketInstance;
