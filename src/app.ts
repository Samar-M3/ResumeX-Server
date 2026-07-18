import express from "express";
import router from "./router/index.ts";
import path from "path";

const app= express();

app.use(express.json());
app.use("/api/v1", router);
app.get("/",(req,res)=>{
    res.send("Server running!");
})


export default app;
