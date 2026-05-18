import {cusLogger} from '../cusLogger.mjs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import PlayerModel from "./playerModel.mjs";
import nodeDiskInfo from 'node-disk-info';

const __dirname = dirname(fileURLToPath(import.meta.url));

export async function produceMediaFileDownloadList(playerModel) {
    let downloadList = []

    try {
        let displayContent = JSON.parse(playerModel.playcontent);
        let displayMediaFileList = getMediaFileOfDisplay(displayContent);
        downloadList = findDownloadList(playerModel, displayMediaFileList);
        //cusLogger.info(displayMediaFileList)
    } catch (error) {
        cusLogger.error("Error exceuting: at produceMediaFileDownloadList()", error);
    }
    // cusLogger.info("downloadList", downloadList);
    return downloadList;
}

function findDownloadList(playerConfig, displayMediaFileList) {
    let downloadList = []
    cusLogger.info(`playerConfig.mediaSaveDir: -> ${playerConfig.mediaSaveDir}` )
    displayMediaFileList.forEach(mediaFile=>{
        let mediaUrl = ""
        let mediaSavePath = ""
        if (mediaFile.sourcePath == "" ) {
            mediaUrl = playerConfig.iserver + path.join(playerConfig.media_path, mediaFile.fileName)
            mediaSavePath = path.join(playerConfig.mediaSaveDir, mediaFile.fileName)
        } else {  // for that mediasource is not number the same brand save directory
            mediaUrl = playerConfig.iserver + path.join(mediaFile.sourcePath, mediaFile.fileName)
            let mediaSaveDir = playerConfig.frontend_root + mediaFile.sourcePath
            mediaSavePath = path.join(mediaSaveDir, mediaFile.fileName)
        }
        //cusLogger.info("-->", mediaSavePath)
        if (!fs.existsSync(mediaSavePath) && mediaFile.fileName != "" ) {
            downloadList.push({"mediaUrl": mediaUrl,
                               "savePath": mediaSavePath})
        }
    });

    return downloadList
}

function getMediaFileOfDisplay(displayContent) {
    const mediaSourceType = ["image", "video", "pdf", "proImage", "proVideo"];
    let mediaFileList = [];
 
    const playlists = displayContent.playlists;
    playlists.forEach(playlist => {
         playlist.playclips.forEach(playclip => {
             playclip.clip.clipframes.forEach(clipframe =>  {
                 clipframe.frame.elements.forEach(element =>  {
                     //the target of element is a MediaSource model
                     if (element.mediasource != undefined) {
                         let mediaType = element.mediasource.media_type.value;
                         if (mediaSourceType.includes(mediaType)) {
                            mediaFileList.push(getMediasourcesStorePathfileName(element.mediasource.content));
                            // if mediaType of target element is video
                            /*
                            if (mediaType === "video") {
                                // handle video specific logic get the video file thumbnail image also
                                let videoThumbnail = getVideoThumbnail(element.mediasource.content);
                                mediaFileList.push(videoThumbnail);
                            }*/
                            //end
                         }
                     }
                     // the target of element is an FusionView model
                     if (element.fusionview != undefined) {
                        let fusionviewInvolvedSourceFile = getFusionviewInvolvedSourceFile(element.fusionview);
                        mediaFileList = [...mediaFileList, ...fusionviewInvolvedSourceFile ];
                     }
                 });
             });
         });
     });
 
     const layoutBlockClips = displayContent.layoutBlockClips;
     layoutBlockClips.forEach(layoutClip =>  {
        layoutClip.clipframes.forEach(clipframe =>  {
             clipframe.frame.elements.forEach(element =>  {
                 //the target of element is a MediaSource model
                 if ( element.mediasource != undefined ){
                     console.log("downloadLoad:", element.mediasource);
                     let mediaType = element.mediasource.media_type.value;
                     if (mediaSourceType.includes(mediaType)) {
                        mediaFileList.push(getMediasourcesStorePathfileName(element.mediasource.content));
                     }
                 }
                 // the target of element is an FusionView models
                 if (element.fusionview != undefined ) {
                    let layoutBlockFusionviewInvolvedSourceFile = getFusionviewInvolvedSourceFile(element.fusionview);
                    mediaFileList = [...mediaFileList, ...layoutBlockFusionviewInvolvedSourceFile ];
                 }
             });
        });
    });
    // cusLogger.info("mediaFileList", mediaFileList);

     // get brandwebfontcss and
     const brandWebfontCss = displayContent.brand.webfontcss;
     const file_name = path.basename(brandWebfontCss);
     const storePath = path.dirname(brandWebfontCss);
    //  cusLogger.info("brandWebfontCss-storePath:", storePath);
     mediaFileList.push({"sourcePath": storePath, "fileName":  file_name});
 
     // get orgWebfont Sources download list
     const webfontSources = displayContent.webfontSources;
     webfontSources.forEach(webfontSource => {
        mediaFileList.push(getMediasourcesStorePathfileName(webfontSource.content));
     });
        
     // get proStatusImage Sources download list
     if (displayContent.statusImageSources != undefined) {
         // for statusImage in displayContent['statusImageSources']:
         displayContent.statusImageSources.forEach( statusImage =>{
             mediaFileList.push(getMediasourcesStorePathfileName(statusImage.content));
         })
     }
 
//      cusLogger.info(`mediaFileList: ${JSON.stringify(mediaFileList)}`)
     return mediaFileList
 }
 
 function getFusionviewInvolvedSourceFile(fusionview) {
     let fusionViewSourceFile = [];
     // fusionLayout["mediasource"]
     const fusionLayout = fusionview.fusionLayout;
     if (fusionLayout.mediasource != undefined) {
         fusionViewSourceFile.push(getMediasourcesStorePathfileName(fusionLayout.mediasource.content));
     }
            
     // fusionLayout[staticElements]
     fusionLayout.staticElements.forEach(staticElement => {
         if (staticElement.mediasource != undefined) {
             fusionViewSourceFile.push(getMediasourcesStorePathfileName(staticElement.mediasource.content));
         }
     });
 
     // fusionLayout[listBlocks]
     fusionLayout.listBlocks.forEach( listBlock => {
         // listBlock[listItems]
         listBlock.listItems.forEach( listItem => {
             const itemShape = listItem.itemShape
             if (itemShape.mediasource != undefined){
                 fusionViewSourceFile.push(getMediasourcesStorePathfileName(itemShape.mediasource.content));
             }
             // fusionLayout[staticElements]
             itemShape.staticElements.forEach( staticElement => {
                 if (staticElement.mediasource != undefined ) {
                     fusionViewSourceFile.push(getMediasourcesStorePathfileName(staticElement.mediasource.content));
                 }
             });
         });
     });
 
     /* ooking fusionItems (product images) mediasource files
        fusionItems -> bounditem -> mediasources
     */    
     fusionview.fusionItems.forEach( fusionItem => {
         const bounditem = fusionItem.bounditem;
         if (bounditem.mediasources.length) {
             fusionViewSourceFile.push(getMediasourcesStorePathfileName(bounditem.mediasources[0].content));    
         }
     });
     return fusionViewSourceFile;
 }
 
 function getMediasourcesStorePathfileName(mediasourceContent) {
     const storePath = path.dirname(mediasourceContent);
     const file_name = path.basename(mediasourceContent);
     return {"sourcePath": storePath, "fileName": file_name}
 }
 
function getVideoThumbnail(videoFilePath) {
    let thumbnailPath = videoFilePath.substring(0, videoFilePath.lastIndexOf("/"));
    // create the thumbs folder if it doesn't exist
    const thumbsFolder = path.join(thumbnailPath, "thumbs");
    const publicFolder = path.join(__dirname, "../public");
    const checkThumbsPath = path.join(publicFolder, thumbsFolder);
    // console.log(`Checking for thumbnails at: ${checkThumbsPath}`);
    if (!fs.existsSync(checkThumbsPath)) {
        fs.mkdirSync(checkThumbsPath);
    }
    thumbnailPath = thumbnailPath + "/thumbs" + videoFilePath.substring(videoFilePath.lastIndexOf("/"), videoFilePath.length);
    thumbnailPath = thumbnailPath.substring(0, thumbnailPath.lastIndexOf(".")) + ".jpg";
    return {"sourcePath": path.dirname(thumbnailPath), "fileName": path.basename(thumbnailPath)};
}

// methods for support frontend websocket call function
function convertToMB(bytes) {
  return bytes / (1024 * 1024);
}
// get directory file list rows
function getDirListRows(dirFullPath) {
  let fileListRows = [];
  if (fs.existsSync(dirFullPath)) {
      let files = fs.readdirSync(dirFullPath, 'utf8');
      for (let file of files) {
        const name = path.basename(file);
        const ext = path.extname(file);
        const size = fs.statSync(path.join(dirFullPath, file)).size;
        const mtime = parseInt(fs.statSync(path.join(dirFullPath, file)).mtimeMs / 1000);
        
        fileListRows.push({ "ext": ext, "name": name, "size": size, "date": mtime})
      }        
  }
  return fileListRows;
}

async function mediaSourceFileList() {
  let playerModel =  new PlayerModel();
  await playerModel.bindData();
  // get default brand source directory file list
  let fileListRows = [];
  const mediaPathSplit = playerModel.media_path.split('/')
  //console.log(`mediaPathSplit: ${mediaPathSplit}`);
  // #get all brand soruce folder of organiztion
  const orgMediaPath = path.join(playerModel.frontend_root, mediaPathSplit[1], mediaPathSplit[2]) // .../isplayer/frontend/media/org_2/
  //console.log(`orgMediaPath: ${orgMediaPath}`);
  if (fs.existsSync(orgMediaPath)){
      const sub_folders = fs.readdirSync(orgMediaPath, 'utf8');
      sub_folders.forEach(folderName=>{
        if ( folderName.substring(0, 6) == "brand_") {
          let lookupBrandFolderPath = orgMediaPath +'/' + folderName + '/source/';
          fileListRows = [...fileListRows, ...getDirListRows(lookupBrandFolderPath)];
        }
      })     
  }
  
  // #get webfont directory files
  const webfontDir = path.join(orgMediaPath, '/webfont/');
  if (fs.existsSync(webfontDir)){
    fileListRows = [...fileListRows, ...getDirListRows(webfontDir)];
  }
  
  // # looking for involved iFusion Master images
  const iFusionMasterMediaSaveDir = path.join(playerModel.frontend_root, '/media/org_1/brand_6/source/');
  if (fs.existsSync(iFusionMasterMediaSaveDir)){
    fileListRows = [...fileListRows, ...getDirListRows(iFusionMasterMediaSaveDir)];
  }

  return fileListRows
}

function getDeleteFileFullPath(frontend_root, media_path, delFile) {
    const mediaPath = media_path.split('/');
    const orgFolder = path.join(frontend_root, mediaPath[1], mediaPath[2]);
    // console.log("orgFolder", orgFolder);
    const lookupFolders = fs.readdirSync(orgFolder, 'utf8');
    let delFileFullPath = "";

    // find in source folder of brands 
    lookupFolders.forEach( (brandFolder) => {
      if ( brandFolder.substring(0, 6) == "brand_") {
        const lookupBrandSourceDir = path.join(orgFolder, brandFolder, "source" );
        // console.log("sub_folders", lookupBrandSourceDir);
        const fileListOfSource = fs.readdirSync(lookupBrandSourceDir, 'utf8');
        if ( fileListOfSource.find( f => f == delFile) ) {
          delFileFullPath = path.join(lookupBrandSourceDir, delFile);
        }
      }
    });

    // find in webfont folder
    if ( delFileFullPath == "") {
      const webfontDir = path.join(orgFolder, "webfont");
      const fileListOfWebfont = fs.readdirSync(webfontDir, 'utf8');
      if ( fileListOfWebfont.find( f => f == delFile) ) {
        delFileFullPath = path.join(webfontDir, delFile);
      }
    }

    return delFileFullPath;

}

export async function playerStorageStatus() {
  // Placeholder for future implementation
  console.log(`playerStorageStatus`);
  const mediaSourceList = await mediaSourceFileList();
  let playerStorage, UsedSpace, freeSpace;
  try {
    const disks = nodeDiskInfo.getDiskInfoSync();
    // console.log('All Disks:', disks);
    // disks.forEach(dk=>{
    //   console.log(`Disks: ${dk._filesystem}`);
    // })
    let disk = disks[0];
    // if (disks.find((d) => d._filesystem == "/dev/disk3s1s1")) {
    //   disk = disks.find((d) => d._filesystem == "/dev/disk3s1s1");
    // }
    // console.log('Filesystem:', disk.filesystem);
    // console.log('Blocks:', disk.blocks);
    // console.log(`Used: ${disk.used}`);
    UsedSpace = `${parseInt(convertToMB(disk.used))} GB`;
    // console.log(`UsedSpace: ${UsedSpace}`);

    // console.log(`Available: ${disk.available}`);
    freeSpace = `${parseInt(convertToMB(disk.available))} GB`;
    console.log(`freeSpace: ${freeSpace}`);

    // console.log(`Capacity: ${disk.capacity}`);
    playerStorage = `${parseInt(convertToMB(disk.used + disk.available))} GB`;
    console.log(`playerStorage: ${playerStorage}`);
    return {
        playerStorage: playerStorage,
        freeSpace: freeSpace,
        mediaSourceList: mediaSourceList,
    };
  } catch (e) {
    console.log(e);
    freeSpace = `--- GB`;
    playerStorage = `--- GB`;
    return {
        playerStorage: playerStorage,
        freeSpace: freeSpace,
        mediaSourceList: mediaSourceList,
    };
  }

}

export async function playerDeleteFiles(deleteFiles) {
    // Placeholder for future implementation
    console.log(`playerDeleteFiles reply`);
    let playerModel =  new PlayerModel();
    await playerModel.bindData();
        try {
          deleteFiles.forEach( (file) =>{
              const fileFullPath = getDeleteFileFullPath(playerModel.frontend_root, playerModel.media_path, file['name']);
              console.log(`to be delete: ${fileFullPath}`);
              if (fileFullPath != "") fs.unlinkSync(fileFullPath);
            });
        } catch (error) {
            console.log(`Error: ${error.message}`);
        }  

    const storageStatus = await playerStorageStatus();
    return storageStatus;
}