// SPDX-License-Identifier: GPL-3.0-or-later
import {createVialApi} from '../tauri-shim/create-vial-api'
import * as io from './file-io'
import * as storage from './storage'
import {saveVil} from './mapper'
window.vialAPI=createVialApi({
 ...storage,...io,saveLayout:saveVil,
 listDevices:async()=>[],isDeviceOpen:async()=>false,closeDevice:async()=>{},
 syncAuthStatus:async()=>({authenticated:false}),syncHasPassword:async()=>false,
 syncHasPendingChanges:async()=>false,syncListUndecryptable:async()=>[],
 notificationFetch:async()=>({notifications:[]}),updateCheck:async()=>({status:'disabled'}),
 windowStartedHidden:async()=>false,windowIsVisible:async()=>true,
 hubFetchMyPosts:async()=>({success:true,posts:[]}),hubGetOrigin:async()=>'',
 typingAnalyticsListKeyboards:async()=>[],langList:async()=>[],
 isAlwaysOnTopSupported:async()=>false,
})
