"use client";
import { useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { db } from "@/lib/supabase";

const sections = ["Overview", "Point of sale", "Inventory", "Waiters", "Staff", "Expenses", "Reports"];
const money = (n:number) => new Intl.NumberFormat("en-KE", {style:"currency",currency:"KES",maximumFractionDigits:0}).format(n || 0);

export default function Home() {
  const supabase = useMemo(() => db(), []);
  const [session, setSession] = useState<Session|null>(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [section, setSection] = useState("Overview");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [products, setProducts] = useState<any[]>([]);
  const [sales, setSales] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [staff, setStaff] = useState<any[]>([]);
  const [tabs, setTabs] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [cart, setCart] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [payment, setPayment] = useState("cash");
  const [discount, setDiscount] = useState("0");
  const [received, setReceived] = useState("");
  const role = String(session?.user.app_metadata?.role || "cashier");
  const admin = role === "admin" || role === "owner";

  async function load() {
    const results = await Promise.all([
      supabase.from("products").select("*,inventory_balances(quantity)").order("name"),
      supabase.from("sales").select("*").order("created_at", {ascending:false}).limit(10),
      supabase.from("daily_sales_summary").select("*").order("business_date", {ascending:false}).limit(1),
      supabase.from("staff_members").select("*").eq("is_active", true).order("full_name"),
      supabase.from("waiter_tabs").select("*,staff_members(full_name),waiter_issues(id,quantity,returned_quantity,sale_type,status,products(name,bottle_price,shot_price))").eq("status", "open"),
      supabase.from("expenses").select("*").order("incurred_at", {ascending:false}).limit(10)
    ]);
    if (results[0].data) setProducts(results[0].data);
    if (results[1].data) setSales(results[1].data);
    if (results[2].data) setSummary(results[2].data[0] || {});
    if (results[3].data) setStaff(results[3].data);
    if (results[4].data) setTabs(results[4].data);
    if (results[5].data) setExpenses(results[5].data);
  }

  useEffect(() => {
    supabase.auth.getSession().then(({data}) => { setSession(data.session); setLoading(false); });
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_event, next) => { setSession(next); setLoading(false); });
    return () => subscription.unsubscribe();
  }, [supabase]);
  useEffect(() => { if (session) load(); }, [session]);

  async function run(action:() => Promise<void>) {
    setError(""); setNotice("");
    try { await action(); } catch (e:any) { setError(e?.message || "Action failed"); }
  }

  async function signIn(e:React.FormEvent) {
    e.preventDefault();
    await run(async () => {
      const {error} = await supabase.auth.signInWithPassword({email,password});
      if (error) throw error;
    });
  }

  function addToCart(product:any, kind:string) {
    setCart(current => [...current, {product,kind,quantity:1}]);
  }

  function changeQty(index:number, delta:number) {
    setCart(current => current.map((line,i) => i === index ? {...line,quantity:Math.max(1,line.quantity+delta)} : line));
  }

  const total = cart.reduce((sum,line) => sum + line.quantity * Number(line.kind === "shot" ? line.product.shot_price : line.product.bottle_price), 0) - Number(discount || 0);
  const filteredProducts = products.filter(p => (p.name + " " + (p.brand || "")).toLowerCase().includes(search.toLowerCase()));

  async function completeSale() {
    await run(async () => {
      if (!cart.length) throw new Error("Add products to the cart first.");
      const items = cart.map(line => ({
        product_id:line.product.id,
        quantity:line.quantity,
        sale_type:line.kind,
        unit_price:Number(line.kind === "shot" ? line.product.shot_price : line.product.bottle_price),
        ...(line.kind === "shot" ? {volume_ml:Number(line.product.shot_size_ml)} : {})
      }));
      const {data,error} = await supabase.rpc("checkout_sale", {
        p_items:items,
        p_payments:[{method:payment,amount:Number(received || total)}],
        p_discount:Number(discount)
      });
      if (error) throw error;
      setNotice("Sale completed. Receipt ID: " + data);
      setCart([]); setDiscount("0"); setReceived("");
      await load();
    });
  }

  async function addProduct(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await run(async () => {
      const f = new FormData(e.currentTarget);
      const {error} = await supabase.from("products").insert({
        name:String(f.get("name")),
        brand:String(f.get("brand")) || null,
        product_type:String(f.get("type")),
        unit:String(f.get("unit")),
        bottle_size_ml:Number(f.get("size")) || null,
        shot_size_ml:Number(f.get("shot")) || null,
        cost_price:Number(f.get("cost")),
        bottle_price:Number(f.get("price")),
        shot_price:Number(f.get("shotprice")) || null
      });
      if (error) throw error;
      setNotice("Product added.");
      await load();
    });
  }

  async function receiveStock(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await run(async () => {
      const f = new FormData(e.currentTarget);
      const quantity = Number(f.get("quantity"));
      const unitCost = Number(f.get("unit_cost"));
      const {data:purchase,error} = await supabase.from("purchases").insert({
        status:"draft", subtotal:quantity*unitCost, total:quantity*unitCost,
        invoice_number:String(f.get("invoice")) || null
      }).select("id").single();
      if (error) throw error;
      const {error:itemError} = await supabase.from("purchase_items").insert({
        purchase_id:purchase.id, product_id:String(f.get("product")),
        quantity, unit_cost:unitCost
      });
      if (itemError) throw itemError;
      const {error:receiveError} = await supabase.rpc("receive_purchase",{p_purchase_id:purchase.id});
      if (receiveError) throw receiveError;
      setNotice("Purchase received and stock updated.");
      await load();
    });
  }

  async function addStaff(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await run(async () => {
      const f = new FormData(e.currentTarget);
      const {error} = await supabase.from("staff_members").insert({
        full_name:String(f.get("name")), staff_code:String(f.get("code")) || null,
        phone:String(f.get("phone")) || null, role:String(f.get("role"))
      });
      if (error) throw error;
      setNotice("Staff member added.");
      await load();
    });
  }

  async function addExpense(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await run(async () => {
      const f = new FormData(e.currentTarget);
      const {error} = await supabase.from("expenses").insert({
        category:String(f.get("category")), description:String(f.get("description")),
        amount:Number(f.get("amount")), payment_method:String(f.get("method"))
      });
      if (error) throw error;
      setNotice("Expense recorded.");
      await load();
    });
  }

  async function openTab(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await run(async () => {
      const f = new FormData(e.currentTarget);
      const {error} = await supabase.from("waiter_tabs").insert({
        waiter_id:String(f.get("waiter")), table_label:String(f.get("table")) || null
      });
      if (error) throw error;
      setNotice("Waiter tab opened.");
      await load();
    });
  }

  async function issueStock(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await run(async () => {
      const f = new FormData(e.currentTarget);
      const {error} = await supabase.rpc("issue_waiter_item", {
        p_waiter_tab_id:String(f.get("tab")), p_product_id:String(f.get("product")),
        p_quantity:Number(f.get("quantity")), p_sale_type:String(f.get("type"))
      });
      if (error) throw error;
      setNotice("Stock issued to waiter.");
      await load();
    });
  }

  async function returnStock(issue:any) {
    const answer = window.prompt("Quantity returned?", String(issue.quantity - issue.returned_quantity));
    if (!answer) return;
    await run(async () => {
      const {error} = await supabase.rpc("return_waiter_item",{p_issue_id:issue.id,p_quantity:Number(answer)});
      if (error) throw error;
      setNotice("Waiter return recorded.");
      await load();
    });
  }

  async function collectWaiterTab(tab:any) {
    const issues = tab.waiter_issues || [];
    const due = issues.filter((item:any)=>item.status==="issued" || item.status==="partially_returned")
      .reduce((sum:number,item:any)=>sum + (Number(item.quantity)-Number(item.returned_quantity)) *
        Number(item.sale_type==="shot" ? item.products?.shot_price || 0 : item.products?.bottle_price || 0),0);
    const amount = window.prompt("Outstanding due: KES " + due.toFixed(2) + "\nAmount received?", due.toFixed(2));
    if (amount === null) return;
    const method = window.prompt("Payment method: cash, mpesa, card, other", "cash");
    if (!method) return;
    await run(async () => {
      const {data,error} = await supabase.rpc("settle_waiter_tab", {
        p_waiter_tab_id:tab.id, p_amount_received:Number(amount),
        p_payment_method:method
      });
      if (error) throw error;
      if (!data) throw new Error("Settlement did not return a result.");
      const result:any = data;
      setNotice(result.settled ? "Waiter tab fully settled." : "Partial collection recorded. Remaining: " + money(Number(result.remaining)));
      await load();
    });
  }

  if (loading) return <main className="login">Loading secure workspace…</main>;
  if (!session) return (
    <main className="login"><div className="box">
      <h1>Galaxy Inn</h1><p>Sign in to the cashier workspace.</p>
      <form onSubmit={signIn}>
        <label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>
        <label>Password<input type="password" required value={password} onChange={e=>setPassword(e.target.value)}/></label>
        <button>Sign in securely</button>
      </form>
      {error && <p className="error">{error}</p>}
    </div></main>
  );

  return (
    <main className="shell">
      <aside>
        <div className="brand"><h2>GALAXY INN</h2><small>POS WORKSPACE</small></div>
        {sections.map(item => <button key={item} className={section===item ? "active" : ""} onClick={()=>setSection(item)}>◦　{item}</button>)}
        <div className="account"><b>{session.user.email}</b><p>{role.toUpperCase()}</p><button onClick={()=>supabase.auth.signOut()}>Sign out</button></div>
      </aside>
      <section className="main">
        <header><div><small>GALAXY INN / {section.toUpperCase()}</small><h1>{section}</h1></div><span>● Live database</span></header>
        {error && <div className="alert error">{error}</div>}
        {notice && <div className="alert">{notice}</div>}

        {section === "Overview" && <>
          <h2>Business snapshot</h2>
          <div className="metrics">
            <Metric title="Today's net sales" value={money(Number(summary.net_sales||0))} foot={(summary.transaction_count||0)+" transactions"}/>
            <Metric title="Amount collected" value={money(Number(summary.amount_collected||0))} foot="Payments received"/>
            <Metric title="Products" value={String(products.length)} foot="Catalogue items"/>
            <Metric title="Open waiter tabs" value={String(tabs.length)} foot="Awaiting cashier"/>
          </div>
          <div className="panel"><h3>Recent sales</h3><SalesTable sales={sales}/></div>
        </>}

        {section === "Point of sale" && <div className="pos">
          <div className="panel"><h3>Product catalogue</h3>
            <input placeholder="Search products…" value={search} onChange={e=>setSearch(e.target.value)}/>
            <div className="cards">{filteredProducts.map(product => <article key={product.id}>
              <b>{product.name}</b><small>{product.brand || product.product_type}</small>
              <strong>{money(Number(product.bottle_price))}</strong>
              <button onClick={()=>addToCart(product,product.product_type==="food"?"unit":"bottle")}>Add bottle / unit</button>
              {product.shot_price !== null && <button className="soft" onClick={()=>addToCart(product,"shot")}>Add shot · {money(Number(product.shot_price))}</button>}
            </article>)}</div>
          </div>
          <div className="panel"><h3>Current sale</h3>
            {cart.map((line,index)=><div className="line" key={index}>
              <span>{line.product.name} · {line.kind}</span>
              <span><button className="soft" onClick={()=>changeQty(index,-1)}>−</button> {line.quantity} <button className="soft" onClick={()=>changeQty(index,1)}>+</button></span>
            </div>)}
            <label>Discount<input type="number" min="0" value={discount} onChange={e=>setDiscount(e.target.value)}/></label>
            <h2>Total {money(Math.max(0,total))}</h2>
            <label>Payment method<select value={payment} onChange={e=>setPayment(e.target.value)}>
              <option value="cash">Cash</option><option value="mpesa">M-Pesa</option><option value="card">Card</option><option value="bank">Bank</option>
            </select></label>
            <label>Amount received<input type="number" value={received} placeholder={String(total)} onChange={e=>setReceived(e.target.value)}/></label>
            <button disabled={!cart.length} onClick={completeSale}>Complete sale</button>
            <button className="soft" onClick={()=>setCart([])}>Clear cart</button>
          </div>
        </div>}

        {section === "Inventory" && <div className="cols">
          <div className="panel"><h3>Stock catalogue</h3><table><thead><tr><th>Product</th><th>Stock</th><th>Retail</th></tr></thead><tbody>
            {products.map(p=><tr key={p.id}><td>{p.name}</td><td>{p.inventory_balances?.[0]?.quantity ?? p.inventory_balances?.quantity ?? 0} {p.unit}</td><td>{money(Number(p.bottle_price))}</td></tr>)}
          </tbody></table></div>
          <div className="panel"><h3>Add product</h3>
            <form onSubmit={addProduct}>
              <label>Name<input name="name" required/></label><label>Brand<input name="brand"/></label>
              <label>Type<select name="type"><option value="spirit">Spirit</option><option value="beer">Beer</option><option value="wine">Wine</option><option value="mixer">Mixer</option><option value="food">Food</option><option value="other">Other</option></select></label>
              <label>Stock unit<select name="unit"><option value="ml">Millilitres (bottles)</option><option value="unit">Individual units</option></select></label>
              <label>Bottle size ml<input name="size" type="number" defaultValue="750"/></label><label>Shot size ml<input name="shot" type="number" defaultValue="30"/></label>
              <label>Cost price<input name="cost" type="number" min="0" defaultValue="0"/></label><label>Bottle / unit price<input name="price" type="number" min="0" defaultValue="0"/></label><label>Shot price<input name="shotprice" type="number" min="0" defaultValue="0"/></label>
              <button disabled={!admin}>Save product</button>
            </form>
            <h3>Receive stock</h3>
            <form onSubmit={receiveStock}>
              <label>Product<select name="product">{products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
              <label>Quantity (bottles / units)<input name="quantity" type="number" min="0.001" step="0.001" defaultValue="1"/></label>
              <label>Unit cost<input name="unit_cost" type="number" min="0" defaultValue="0"/></label>
              <label>Invoice number<input name="invoice"/></label>
              <button disabled={!admin}>Receive purchase · Admin</button>
            </form>
          </div>
        </div>}

        {section === "Waiters" && <div className="cols">
          <div className="panel"><h3>Open waiter tab</h3>
            <form onSubmit={openTab}><label>Waiter<select name="waiter" required>{staff.filter(s=>s.role==="waiter").map(s=><option key={s.id} value={s.id}>{s.full_name}</option>)}</select></label><label>Table / location<input name="table"/></label><button>Open tab</button></form>
            <h3>Issue stock</h3>
            <form onSubmit={issueStock}>
              <label>Open tab<select name="tab">{tabs.map(t=><option key={t.id} value={t.id}>{t.staff_members?.full_name} · {t.table_label||"No table"}</option>)}</select></label>
              <label>Product<select name="product">{products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
              <label>Quantity<input name="quantity" type="number" min="0.001" step="0.001" defaultValue="1"/></label>
              <label>Sale type<select name="type"><option value="bottle">Bottle</option><option value="shot">Shot</option><option value="unit">Unit</option></select></label>
              <button>Issue stock</button>
            </form>
          </div>
          <div className="panel"><h3>Outstanding waiter stock</h3>
            {tabs.map(tab=><div className="waiter" key={tab.id}>
              <div className="line"><b>{tab.staff_members?.full_name} · {tab.table_label || "No table"}</b><button onClick={()=>collectWaiterTab(tab)}>Collect / settle</button></div>
              {(tab.waiter_issues||[]).map((item:any)=><div className="line" key={item.id}>
                <span>{item.products?.name}: {item.quantity-item.returned_quantity} outstanding</span>
                <button className="soft" onClick={()=>returnStock(item)}>Record return</button>
              </div>)}
            </div>)}
          </div>
        </div>}

        {section === "Staff" && <div className="cols">
          <div className="panel"><h3>Add staff member</h3><form onSubmit={addStaff}>
            <label>Full name<input name="name" required/></label><label>Staff code<input name="code"/></label><label>Phone<input name="phone"/></label>
            <label>Role<select name="role"><option value="waiter">Waiter</option><option value="bartender">Bartender</option><option value="other">Other</option></select></label><button>Add staff</button>
          </form><small>Waiters are staff records, not system login accounts.</small></div>
          <div className="panel"><h3>Staff directory</h3>{staff.map(s=><div className="line" key={s.id}><span>{s.full_name}</span><b>{s.role}</b></div>)}</div>
        </div>}

        {section === "Expenses" && <div className="cols">
          <div className="panel"><h3>Record expense</h3><form onSubmit={addExpense}>
            <label>Category<input name="category" required/></label><label>Description<input name="description" required/></label>
            <label>Amount KES<input name="amount" type="number" min="0.01" step="0.01" required/></label>
            <label>Payment<select name="method"><option value="cash">Cash</option><option value="mpesa">M-Pesa</option><option value="bank">Bank</option></select></label><button>Save expense</button>
          </form></div>
          <div className="panel"><h3>Recent expenses</h3>{expenses.map(x=><div className="line" key={x.id}><span>{x.description}<small>{x.category}</small></span><b>{money(Number(x.amount))}</b></div>)}</div>
        </div>}

        {section === "Reports" && <><div className="metrics">
          <Metric title="Net sales" value={money(Number(summary.net_sales||0))} foot="Today"/>
          <Metric title="Collected" value={money(Number(summary.amount_collected||0))} foot="Today"/>
          <Metric title="Discounts" value={money(Number(summary.discounts||0))} foot="Today"/>
          <Metric title="Transactions" value={String(summary.transaction_count||0)} foot="Today"/>
        </div><div className="panel"><h3>Recent sales</h3><SalesTable sales={sales}/></div></>}

        <footer>Galaxy Inn · KES · Africa/Nairobi · No offline transaction synchronisation</footer>
      </section>
    </main>
  );
}

function Metric({title,value,foot}:{title:string;value:string;foot:string}) {
  return <div className="metric"><small>{title}</small><b>{value}</b><span>{foot}</span></div>;
}
function SalesTable({sales}:{sales:any[]}) {
  return <table><thead><tr><th>Receipt</th><th>Date</th><th>Status</th><th>Total</th></tr></thead><tbody>
    {sales.map(s=><tr key={s.id}><td>#{s.receipt_number}</td><td>{new Date(s.created_at).toLocaleString("en-KE")}</td><td>{s.status}</td><td>{money(Number(s.total))}</td></tr>)}
  </tbody></table>;
}