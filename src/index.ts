import dotenv from "dotenv"
import app from "./app.ts";
import mongoose from "mongoose";
dotenv.config({quiet:true});
const PORT = process.env.PORT || process.env.port || 5000;

mongoose.connect(process.env.MONGODB_URI || "").then(()=>{
    console.log("Connected to MongoDB");
    app.listen(PORT, ()=>{
        console.log(`Server running on port ${PORT}`)
    })
}).catch((err)=>{
    console.log(err)
})


