const {defineConfig}=require('@playwright/test')
module.exports=defineConfig({
 testDir:'./tests', workers:1, timeout:45000,
 use:{baseURL:'http://127.0.0.1:5173',channel:process.env.BROWSER_CHANNEL||'msedge',
 viewport:{width:1280,height:800}, launchOptions:{args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}}
})