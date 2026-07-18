import express from "express";
import UserRouter from "./auth.ts";
const router= express.Router();
import path from "path";

const routers=[
    {
        path:"/users",
        route:UserRouter
    },
    {
        path:"/test",
        route:(req:any,res:any)=>{res.send('test route');}
    }
]
routers.map((route:any)=>{
    router.use(route.path, route.route)

})

export default router
