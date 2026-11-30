import express from "express";
import session from "express-session";
import helmet from "helmet";
import multer from "multer";
import bcrypt from "bcryptjs";
import Database from "better-sqlite3";
import dotenv from "dotenv";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
dotenv.config();
const __dirname=path.dirname(fileURLToPath(import.meta.url));
const app=express(), db=new Database(path.join(__dirname,"store.db"));
db.pragma("journal_mode = WAL");
db.exec(`
CREATE TABLE IF NOT EXISTS admins(id INTEGER PRIMARY KEY, username TEXT UNIQUE, password TEXT);
CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT,category TEXT,price INTEGER,description TEXT,image TEXT,active INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY AUTOINCREMENT,customer TEXT,phone TEXT,address TEXT,items TEXT,total INTEGER,status TEXT DEFAULT 'New',created_at TEXT DEFAULT CURRENT_TIMESTAMP);
`);
const count=db.prepare("SELECT COUNT(*) n FROM admins").get().n;
if(!count){
 const user=process.env.ADMIN_USERNAME||"admin", pass=process.env.ADMIN_PASSWORD;
 if(!pass){console.error("Set ADMIN_PASSWORD in .env before first start.");process.exit(1);}
 db.prepare("INSERT INTO admins(username,password) VALUES(?,?)").run(user,bcrypt.hashSync(pass,12));
}
if(!db.prepare("SELECT COUNT(*) n FROM products").get().n){
 const seed=[
 ["Banarasi Silk Saree","Saree",3499,"Elegant festive silk-look saree.","https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=900"],
 ["Floral Georgette Saree","Saree",1899,"Lightweight drape for celebrations.","https://images.unsplash.com/photo-1583391733958-d6e7f3a2b1a8?w=900"],
 ["Classic Partywear Suit","Suit",1499,"Comfortable partywear suit set.","https://images.unsplash.com/photo-1597983073493-88cd35cf93b0?w=900"],
 ["Embroidered Lehenga","Lehnga",7999,"Statement lehenga for special occasions.","https://images.unsplash.com/photo-1583391733981-849840f3c3c7?w=900"]
 ];
 const ins=db.prepare("INSERT INTO products(name,category,price,description,image) VALUES(?,?,?,?,?)");
 seed.forEach(p=>ins.run(...p));
}
app.use(helmet({contentSecurityPolicy:false}));
app.use(express.json({limit:"1mb"}));
app.use(session({secret:process.env.SESSION_SECRET||"development-only-change-me",resave:false,saveUninitialized:false,cookie:{httpOnly:true,sameSite:"lax",secure:process.env.NODE_ENV==="production",maxAge:8*60*60*1000}}));
app.use(express.static(path.join(__dirname,"public")));
const uploadDir=path.join(__dirname,"public","uploads");fs.mkdirSync(uploadDir,{recursive:true});
const upload=multer({storage:multer.diskStorage({destination:uploadDir,filename:(req,file,cb)=>cb(null,Date.now()+"-"+file.originalname.replace(/[^a-zA-Z0-9.-]/g,""))}),limits:{fileSize:4*1024*1024},fileFilter:(req,file,cb)=>cb(null,/^image\/(jpeg|png|webp)$/.test(file.mimetype))});
const admin=(req,res,next)=>req.session.admin?next():res.status(401).json({error:"Please login as admin."});
app.get("/api/products",(req,res)=>res.json(db.prepare("SELECT id,name,category,price,description,image FROM products WHERE active=1 ORDER BY id DESC").all()));
app.post("/api/orders",(req,res)=>{
 const {customer,phone,address,items}=req.body||{};
 if(!customer||!phone||!address||!Array.isArray(items)||!items.length)return res.status(400).json({error:"Please fill all details and add products."});
 let total=0, clean=[];
 for(const x of items){const p=db.prepare("SELECT id,name,price FROM products WHERE id=? AND active=1").get(Number(x.id));const qty=Math.max(1,Math.min(20,Number(x.qty)||1));if(!p)return res.status(400).json({error:"A selected product is unavailable."});total+=p.price*qty;clean.push({id:p.id,name:p.name,price:p.price,qty});}
 const result=db.prepare("INSERT INTO orders(customer,phone,address,items,total) VALUES(?,?,?,?,?)").run(String(customer).slice(0,100),String(phone).slice(0,20),String(address).slice(0,500),JSON.stringify(clean),total);
 res.json({ok:true,orderId:result.lastInsertRowid});
});
app.post("/api/admin/login",(req,res)=>{
 const {username,password}=req.body||{};
 const row=db.prepare("SELECT * FROM admins WHERE username=?").get(username||"");
 if(!row||!bcrypt.compareSync(password||"",row.password))return res.status(401).json({error:"Username or password is incorrect."});
 req.session.admin={id:row.id,username:row.username};res.json({ok:true});
});
app.post("/api/admin/logout",admin,(req,res)=>req.session.destroy(()=>res.json({ok:true})));
app.get("/api/admin/me",(req,res)=>res.json({loggedIn:!!req.session.admin,username:req.session.admin?.username}));
app.get("/api/admin/orders",admin,(req,res)=>res.json(db.prepare("SELECT * FROM orders ORDER BY id DESC").all().map(o=>({...o,items:JSON.parse(o.items)}))));
app.patch("/api/admin/orders/:id",admin,(req,res)=>{const allowed=["New","Confirmed","Shipped","Delivered","Cancelled"];if(!allowed.includes(req.body.status))return res.status(400).json({error:"Invalid status"});db.prepare("UPDATE orders SET status=? WHERE id=?").run(req.body.status,req.params.id);res.json({ok:true});});
app.post("/api/admin/products",admin,upload.single("image"),(req,res)=>{
 const {name,category,price,description,image}=req.body;const p=Number(price);
 if(!name||!["Saree","Suit","Lehnga"].includes(category)||!Number.isInteger(p)||p<1)return res.status(400).json({error:"Enter valid product details."});
 const img=req.file?"/uploads/"+req.file.filename:(image||"");
 const r=db.prepare("INSERT INTO products(name,category,price,description,image) VALUES(?,?,?,?,?)").run(name,category,p,description||"",img);res.json({ok:true,id:r.lastInsertRowid});
});
app.put("/api/admin/products/:id",admin,upload.single("image"),(req,res)=>{
 const {name,category,price,description,image}=req.body,p=Number(price);
 if(!name||!["Saree","Suit","Lehnga"].includes(category)||!Number.isInteger(p)||p<1)return res.status(400).json({error:"Enter valid product details."});
 const img=req.file?"/uploads/"+req.file.filename:(image||"");
 db.prepare("UPDATE products SET name=?,category=?,price=?,description=?,image=? WHERE id=?").run(name,category,p,description||"",img,req.params.id);res.json({ok:true});
});
app.delete("/api/admin/products/:id",admin,(req,res)=>{db.prepare("UPDATE products SET active=0 WHERE id=?").run(req.params.id);res.json({ok:true});});
app.get("*",(req,res)=>res.sendFile(path.join(__dirname,"public","index.html")));
const port=process.env.PORT||3000;app.listen(port,()=>console.log(`Larika Enterprises running on http://localhost:${port}`));
