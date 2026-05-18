# node and yarn commands
# refs: https://www.sitepoint.com/quick-tip-multiple-versions-node-nvm/
npm install -g express-generator
express -v -c
express --no-view

# build frontend
nvm list
nvm use 14 <for build frontend [npm run-script build] >
npm install
node-isplayer/frontend
npm run-script build

# running NodeJS backend server 
nvm use 18 // for run backendls
DEBUG=node-isplayer:* npm start
nodemon app.js

http://localhost:3000/config


# node-isplayer/public path
# on local vs project
/Users/wickylee/devProjects/node-isplayer/public
# on android studio project
/data/data/com.icast.icasttabletplayer/files/nodejs-project/actions/../public/media/org_2/brand_11/source/


# call NodeJS web server action for download default fonts
http://localhost:3000/api/downloadwebfonts


