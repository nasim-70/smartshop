// SmartShop App (split version)
(() => {
  // ----- Utilities -----
  const $ = (sel, root=document) => root.querySelector(sel)
  const $$ = (sel, root=document) => Array.from(root.querySelectorAll(sel))
  const formatBDT = (n) => new Intl.NumberFormat('en-BD').format(Math.round(n))

  // ----- Navbar Active Link on Scroll -----
  const sections = ['home','products','reviews','contact']
  const observer = new IntersectionObserver((entries)=>{
    entries.forEach(e=>{
      if(e.isIntersecting){
        $$('.nav-link').forEach(a=>a.classList.remove('text-brand-700','font-semibold','underline'))
        $(`a[href="#${e.target.id}"]`)?.classList.add('text-brand-700','font-semibold','underline')
      }
    })
  },{rootMargin:'-40% 0px -55% 0px'})
  sections.forEach(id=>{ const node = document.getElementById(id); if(node) observer.observe(node) })

  // Mobile menu
  $('#menuBtn')?.addEventListener('click', ()=> $('#mobileMenu').classList.toggle('hidden'))

  // ----- Theme Toggle -----
  const themeKey = 'smartshop-theme'
  const setTheme = (t)=>{
    document.documentElement.classList.toggle('dark', t==='dark')
    document.body.classList.toggle('bg-slate-900', t==='dark')
    document.body.classList.toggle('text-slate-100', t==='dark')
    $('#themeIcon').textContent = t==='dark' ? '☀️' : '🌙'
    localStorage.setItem(themeKey, t)
  }
  setTheme(localStorage.getItem(themeKey)||'light')
  $('#themeToggle')?.addEventListener('click', ()=> setTheme(document.documentElement.classList.contains('dark')?'light':'dark'))

  // ----- Banner Slider -----
  const bannerTrack = $('#bannerTrack')
  const banners = bannerTrack?.children.length || 0
  let bIndex = 0, bTimer
  const bannerDots = $('#bannerDots')
  if (bannerTrack && bannerDots) {
    for(let i=0;i<banners;i++){
      const dot = document.createElement('button')
      dot.className='w-2.5 h-2.5 rounded-full bg-white/70'
      dot.addEventListener('click', ()=>{ bIndex=i; updateBanner() })
      bannerDots.appendChild(dot)
    }
    function updateBanner(){
      bannerTrack.style.transform = `translateX(-${bIndex*100}%)`
      ;[...bannerDots.children].forEach((d,idx)=> d.style.background = idx===bIndex? 'white' : 'rgba(255,255,255,0.7)')
    }
    function autoBanner(){ clearInterval(bTimer); bTimer=setInterval(()=>{ bIndex=(bIndex+1)%banners; updateBanner() }, 4000) }
    $('#prevBanner').onclick = ()=>{ bIndex=(bIndex-1+banners)%banners; updateBanner(); autoBanner() }
    $('#nextBanner').onclick = ()=>{ bIndex=(bIndex+1)%banners; updateBanner(); autoBanner() }
    updateBanner(); autoBanner()
  }

  // ----- Balance System -----
  const balanceKey = 'smartshop-balance'
  function getBalance(){ return parseInt(localStorage.getItem(balanceKey) || '1000', 10) }
  function setBalance(v){ localStorage.setItem(balanceKey, String(v)); $('#balance').textContent = formatBDT(v) }
  setBalance(getBalance())
  $('#addMoney')?.addEventListener('click', ()=> setBalance(getBalance()+1000))
  $('#resetBalance')?.addEventListener('click', ()=> setBalance(1000))

  // ----- Product Fetch / Render -----
  const API = 'https://fakestoreapi.com'
  let allProducts = []
  async function loadProducts(){
    const res = await fetch(`${API}/products`)
    const data = await res.json()
    allProducts = data.map(p=>({ id:p.id, title:p.title, price:p.price, image:p.image, rating:p.rating?.rate||0, category:p.category }))
    const cats = Array.from(new Set(allProducts.map(p=>p.category)))
    cats.forEach(c=>{ const o=document.createElement('option'); o.value=c; o.textContent=c; $('#categorySelect').appendChild(o) })
    renderProducts()
  }

  function filterAndSort(){
    const q = $('#searchInput').value.trim().toLowerCase()
    const cat = $('#categorySelect').value
    const sort = $('#sortSelect').value
    let arr = allProducts.filter(p=> (!q || p.title.toLowerCase().includes(q)) && (!cat || p.category===cat))
    if(sort==='price-asc') arr.sort((a,b)=>a.price-b.price)
    else if(sort==='price-desc') arr.sort((a,b)=>b.price-a.price)
    else if(sort==='rating-desc') arr.sort((a,b)=>b.rating-a.rating)
    return arr
  }

  function renderProducts(){
    const grid = $('#productGrid')
    grid.innerHTML = ''
    const filtered = filterAndSort()
    filtered.forEach(p=>{
      const card = document.createElement('div')
      card.className = 'rounded-2xl border border-slate-200 p-4 bg-white flex flex-col shadow-soft'
      card.innerHTML = `
        <div class="aspect-square overflow-hidden rounded-xl mb-3 bg-slate-50 grid place-items-center">
          <img src="${p.image}" alt="${p.title}" class="max-h-40 object-contain"/>
        </div>
        <h3 class="font-medium line-clamp-2 mb-1" title="${p.title}">${p.title}</h3>
        <div class="flex items-center justify-between text-sm text-slate-600 mb-3">
          <span>⭐ ${p.rating}</span>
          <span class="font-semibold text-slate-800">৳ ${formatBDT(p.price)}</span>
        </div>
        <div class="mt-auto flex gap-2">
          <button data-id="${p.id}" class="addBtn flex-1 bg-brand-600 hover:bg-brand-700 text-white rounded-xl py-2">Add to Cart</button>
          <button data-id="${p.id}" class="wishBtn px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50" title="Add to Wishlist">♡</button>
        </div>`
      grid.appendChild(card)
    })
    $('#productEmpty').classList.toggle('hidden', filtered.length!==0)
    $$('.addBtn').forEach(btn=> btn.addEventListener('click', ()=> addToCart(parseInt(btn.dataset.id))))
    $$('.wishBtn').forEach(btn=> btn.addEventListener('click', ()=> toggleWishlist(parseInt(btn.dataset.id))))
  }

  $('#searchInput')?.addEventListener('input', renderProducts)
  $('#categorySelect')?.addEventListener('change', renderProducts)
  $('#sortSelect')?.addEventListener('change', renderProducts)
  $('#clearFilters')?.addEventListener('click', ()=>{ $('#searchInput').value=''; $('#categorySelect').value=''; $('#sortSelect').value=''; renderProducts() })

  // ----- Cart System -----
  let cart = [] // {id, title, price, qty}
  const charges = { delivery: 50, shipping: 100 }
  let coupon = null

  function calcSubtotal(){ return cart.reduce((s,i)=> s + i.price * i.qty, 0) }
  function calcDiscount(subtotal){ return coupon==='SMART10' ? subtotal*0.10 : 0 }
  function calcTotal(subtotal){
    const delivery = cart.length? charges.delivery : 0
    const shipping = cart.length? charges.shipping : 0
    const discount = calcDiscount(subtotal)
    return Math.max(0, subtotal + delivery + shipping - discount)
  }

  function addToCart(id){
    const p = allProducts.find(x=>x.id===id)
    if(!p) return
    const subtotal = calcSubtotal()
    const prospectiveSubtotal = subtotal + p.price
    const prospectiveTotal = calcTotal(prospectiveSubtotal)
    if(prospectiveTotal > getBalance()){
      $('#balanceWarn').classList.remove('hidden')
      setTimeout(()=>$('#balanceWarn').classList.add('hidden'), 2000)
      return
    }
    const item = cart.find(x=>x.id===id)
    if(item) item.qty++
    else cart.push({id:p.id, title:p.title, price:p.price, qty:1})
    renderCart()
  }

  function removeFromCart(id){
    const i = cart.findIndex(x=>x.id===id)
    if(i>-1){
      if(cart[i].qty>1) cart[i].qty--
      else cart.splice(i,1)
      renderCart()
    }
  }

  function deleteFromCart(id){
    cart = cart.filter(x=>x.id!==id)
    renderCart()
  }

  function renderCart(){
    const list = $('#cartList')
    list.innerHTML = ''
    cart.forEach(i=>{
      const li = document.createElement('li')
      li.className='flex items-center gap-3 border border-slate-200 rounded-xl p-3'
      li.innerHTML = `
        <div class="flex-1">
          <p class="font-medium line-clamp-1" title="${i.title}">${i.title}</p>
          <p class="text-sm text-slate-600">৳ ${formatBDT(i.price)} × ${i.qty}</p>
        </div>
        <div class="flex items-center gap-2">
          <button class="dec px-2 py-1 rounded-lg border">−</button>
          <button class="inc px-2 py-1 rounded-lg border">+</button>
          <button class="del px-2 py-1 rounded-lg border" title="Remove">×</button>
        </div>`
      li.querySelector('.inc').addEventListener('click', ()=> addToCart(i.id))
      li.querySelector('.dec').addEventListener('click', ()=> removeFromCart(i.id))
      li.querySelector('.del').addEventListener('click', ()=> deleteFromCart(i.id))
      list.appendChild(li)
    })
    $('#cartEmpty').classList.toggle('hidden', cart.length!==0)
    updateTotals()
  }

  function updateTotals(){
    const subtotal = calcSubtotal()
    const delivery = cart.length? charges.delivery : 0
    const shipping = cart.length? charges.shipping : 0
    const discount = calcDiscount(subtotal)
    const total = Math.max(0, subtotal + delivery + shipping - discount)
    $('#subtotal').textContent = formatBDT(subtotal)
    $('#delivery').textContent = formatBDT(delivery)
    $('#shipping').textContent = formatBDT(shipping)
    $('#discount').textContent = formatBDT(discount)
    $('#total').textContent = formatBDT(total)
    $('#checkoutBtn').disabled = total===0
  }

  $('#applyCoupon')?.addEventListener('click', ()=>{
    const code = $('#couponInput').value.trim().toUpperCase()
    if(code==='SMART10'){
      coupon='SMART10'
      $('#couponMsg').textContent='✅ 10% discount applied.'
    } else if(code===''){
      coupon=null
      $('#couponMsg').textContent='Coupon cleared.'
    } else {
      coupon=null
      $('#couponMsg').textContent='❌ Invalid coupon.'
    }
    updateTotals()
  })

  $('#checkoutBtn')?.addEventListener('click', ()=>{
    const total = parseFloat($('#total').textContent.replace(/,/g,''))
    const bal = getBalance()
    if(total>bal){
      $('#balanceWarn').classList.remove('hidden')
      return
    }
    setBalance(bal - total)
    cart = []
    coupon = null
    $('#couponInput').value=''
    $('#couponMsg').textContent=''
    renderCart()
    alert('🎉 Purchase successful!')
  })

  // ----- Wishlist System -----
  let wishlist = [] // [{id, title, price}]
  const wishKey = 'smartshop-wishlist'
  function saveWishlist(){ localStorage.setItem(wishKey, JSON.stringify(wishlist)) }
  function loadWishlist(){ try{ wishlist = JSON.parse(localStorage.getItem(wishKey)||'[]') }catch{ wishlist=[] } }
  function inWishlist(id){ return wishlist.some(w=> w.id===id) }
  function toggleWishlist(id){
    const p = allProducts.find(x=>x.id===id)
    if(!p) return
    if(inWishlist(id)) wishlist = wishlist.filter(w=> w.id!==id)
    else wishlist.push({id:p.id, title:p.title, price:p.price})
    saveWishlist(); renderWishlist()
  }
  function renderWishlist(){
    const list = $('#wishList')
    if(!list) return
    list.innerHTML = ''
    wishlist.forEach(w=>{
      const li = document.createElement('li')
      li.className='flex items-center gap-3 border border-slate-200 rounded-xl p-3'
      li.innerHTML = `
        <div class="flex-1">
          <p class="font-medium line-clamp-1" title="${w.title}">${w.title}</p>
          <p class="text-sm text-slate-600">৳ ${formatBDT(w.price)}</p>
        </div>
        <div class="flex items-center gap-2">
          <button class="move px-2 py-1 rounded-lg border" title="Add to Cart">➕</button>
          <button class="remove px-2 py-1 rounded-lg border" title="Remove">×</button>
        </div>`
      li.querySelector('.move').addEventListener('click', ()=>{ addToCart(w.id); toggleWishlist(w.id) })
      li.querySelector('.remove').addEventListener('click', ()=> toggleWishlist(w.id))
      list.appendChild(li)
    })
    $('#wishEmpty').classList.toggle('hidden', wishlist.length!==0)
  }

  // ----- Reviews (external JSON) -----
  async function loadReviews(){
    try{
      const res = await fetch('reviews.json')
      const reviews = await res.json()
      const reviewTrack = $('#reviewTrack')
      reviewTrack.innerHTML = ''
      reviews.forEach(r=>{
        const card = document.createElement('div')
        card.className='min-w-full'
        card.innerHTML = `
          <div class="rounded-xl border border-slate-200 p-4 bg-white">
            <div class="flex items-center justify-between">
              <p class="font-semibold">${r.name}</p>
              <p class="text-sm text-slate-600">${new Date(r.date).toLocaleDateString()}</p>
            </div>
            <p class="mt-1 text-yellow-600">${'⭐'.repeat(r.rating)}</p>
            <p class="mt-2 text-slate-700">${r.comment}</p>
          </div>`
        reviewTrack.appendChild(card)
      })
      let rIndex=0, rTimer
      function updateReview(){ reviewTrack.style.transform = `translateX(-${rIndex*100}%)` }
      function autoReview(){ clearInterval(rTimer); rTimer=setInterval(()=>{ rIndex=(rIndex+1)%reviews.length; updateReview() }, 5000)}
      $('#prevReview').onclick = ()=>{ rIndex=(rIndex-1+reviews.length)%reviews.length; updateReview(); autoReview() }
      $('#nextReview').onclick = ()=>{ rIndex=(rIndex+1)%reviews.length; updateReview(); autoReview() }
      updateReview(); autoReview()
    }catch{ /* silent */ }
  }

  // ----- Contact Form Validation -----
  $('#contactForm')?.addEventListener('submit', (e)=>{
    e.preventDefault()
    const fd = new FormData(e.target)
    const name = (fd.get('name')||'').toString().trim()
    const email = (fd.get('email')||'').toString().trim()
    const msg = (fd.get('message')||'').toString().trim()
    if(!name || !email || !msg){ $('#contactMsg').textContent='Please fill all fields.'; $('#contactMsg').className='text-red-600'; return }
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    if(!validEmail){ $('#contactMsg').textContent='Please enter a valid email.'; $('#contactMsg').className='text-red-600'; return }
    $('#contactMsg').textContent='Thanks! We\'ll get back to you soon.'; $('#contactMsg').className='text-green-600'
    e.target.reset()
  })

  // ----- Footer Helpers -----
  $('#year').textContent = new Date().getFullYear()
  $('#backToTop')?.addEventListener('click', ()=> window.scrollTo({top:0, behavior:'smooth'}))

  // ----- Init -----
  loadProducts().then(()=>{ loadWishlist(); renderWishlist() }).catch(()=>{
    $('#productGrid').innerHTML = '<p class="text-red-600">Failed to load products. Please check your internet connection.</p>'
  })
  loadReviews()
})()
