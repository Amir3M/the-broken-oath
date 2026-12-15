(function offlineWorker(files, version) {
  const scope = self.registration.scope
  const namespace = 'broken-oath:' + scope + ':'
  const name = namespace + version
  const index = new URL('index.html', scope).href
  const requests = new Map(
    files.map(([path, integrity]) => {
      const url = new URL(path, scope).href
      return [url, new Request(url, { integrity, cache: 'reload', mode: 'same-origin' })]
    }),
  )

  // addAll checks response integrity before atomically committing the batch.
  // Only take over after the entire new pack has passed its integrity checks.
  self.addEventListener('install', (event) => {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(name)
        await cache.addAll([...requests.values()])
        await self.skipWaiting()
      })(),
    )
  })

  self.addEventListener('activate', (event) => {
    event.waitUntil(
      (async () => {
        if (await verify().catch(() => false)) {
          const obsolete = (await caches.keys()).filter((key) => key.startsWith(namespace) && key !== name)
          await Promise.all(obsolete.map((key) => caches.delete(key)))
        }
        await self.clients.claim()
        // A legacy cache-first worker returned its old index even for deep links.
        // Only refresh explicit update links left unhandled by that old page.
        const windows = await self.clients.matchAll({ type: 'window' })
        for (const client of windows) {
          if (!client.url.startsWith(scope)) continue
          const url = new URL(client.url)
          const target = url.searchParams.get('update')
          if (target !== 'graphics' && target !== 'menu') continue
          url.searchParams.delete('update')
          if (target === 'graphics') url.searchParams.set('trials', 'high')
          // The navigation's fetch waits for activation to finish.
          void client.navigate(url.href).catch(() => {})
        }
      })(),
    )
  })

  async function verify() {
    const cache = await caches.open(name)
    for (const [url, request] of requests) {
      const saved = await cache.match(url, { ignoreVary: true })
      if (saved?.ok) {
        const digest = await crypto.subtle.digest('SHA-256', await saved.arrayBuffer())
        const hash = btoa(String.fromCharCode(...new Uint8Array(digest)))
        if (request.integrity === 'sha256-' + hash) continue
      }
      // Repair evicted files only with bytes from this version, including during updates.
      await cache.add(request)
    }
    return true
  }

  self.addEventListener('message', (event) => {
    const port = event.ports[0]
    if (event.data?.type !== 'CHECK' || !port) return
    event.waitUntil(
      verify()
        .catch(() => false)
        .then((ready) => port.postMessage({ ready, version })),
    )
  })

  self.addEventListener('fetch', (event) => {
    const request = event.request
    if (request.method !== 'GET' || !request.url.startsWith(scope)) return
    const url = new URL(request.url)
    url.search = ''
    const key = request.mode === 'navigate' ? index : url.href
    const asset = requests.get(key)
    if (!asset) return
    event.respondWith(
      (async () => {
        const cache = await caches.open(name)
        const hit = await cache.match(key, { ignoreVary: true })
        if (hit) return hit
        const response = await fetch(asset)
        if (response.ok) await cache.put(key, response.clone()).catch(() => {})
        return response
      })(),
    )
  })
})([["assets/cinzel-latin-600-normal-CH_LB4su.woff","sha256-fP+0DRwChh/Q8v7flEbza504zjEscjknZn68/8hpCJQ="],["assets/cinzel-latin-600-normal-Dd5YO2UX.woff2","sha256-Ye/CfOt9CLuEFlL6iXnAtoM7klSLf5VEwHlopsAvKOQ="],["assets/cinzel-latin-700-normal-C-gK7hA8.woff","sha256-g+pB5DmiU7TUNsyJXQeg1H9xTEgWoj6G3zXEQu3f+vs="],["assets/cinzel-latin-700-normal-Dkw14w9r.woff2","sha256-jvoiT+cP7xiKOcCV4hi4H9MQYYCfJ1JTfjOp7HucImM="],["assets/crimson-pro-latin-400-italic-BJbyz_Tg.woff2","sha256-H6x42GVobk4SNuXlmfAsiv4F3VnQQ0RVPMRaFg1TrGM="],["assets/crimson-pro-latin-400-italic-iL-nM4zC.woff","sha256-WO9m1Kg9r3RQ9ayX7fXxzASMkMJqn5bg1m9uIU3T6cw="],["assets/crimson-pro-latin-400-normal-B4SlG4wx.woff2","sha256-0qOhRjh9kbjUdtUIhJ3R2To8vehdHg0wPj1clwcmpwM="],["assets/crimson-pro-latin-400-normal-BzhyrSeK.woff","sha256-lNTIUVve+tcvDfOO9/wfQiU7YO9XIgdbTfbGWtm5L5Q="],["assets/index-C6hrfXGV.js","sha256-Y7DhdnaStmfLHw+lY5WBRHfq4N6KF0X3yMJKgdUn1Vs="],["assets/index-EIKFmcOP.css","sha256-ypXst/4rrrXWcOw98Px2BivV5v62DScwUEeU0vEWhcA="],["assets/three-CT3_vaXx.js","sha256-W9/M621svSYo3uyWFMMHR9WFtsrq7v1jzxaRn8tcyq8="],["assets/vazirmatn-arabic-400-normal-C4W5XURk.woff","sha256-5GkHxr4/VYVMCxVLlQK1vw1oYGPRFUvC3MJ6kyLr9z4="],["assets/vazirmatn-arabic-400-normal-DMZFCm7K.woff2","sha256-4xgw06UuAlmxdjJjhdgrxGlYGpiYBGMA3kblwA9rcGQ="],["card-battle.jpg","sha256-I8PNFZZFsteDrX1JRLlg5A2b+N9xseZUtZPaBDrHCNc="],["card-camp.jpg","sha256-+K3WMcnBEkbFM57Mff3iom3CXjfbqBoIAaEuZyl3Icg="],["card-forest.jpg","sha256-N8QvAzL2at/6bDxtLug/sSe0Jywk5ZYEczQVzPwoneg="],["card-outer-wall.jpg","sha256-tUJQpSyizAjVC3CfSiNFWTNJY1i1XeIDbk80tkDjRW0="],["card-ride.jpg","sha256-4ivNsvTbIRXMplD6TTY4mJGfolwNjUr0kVyMxpGIHS4="],["card-siege.jpg","sha256-bNUVg5adsep3Wy1zFZ/WyCfjBv2cMc/z/5aab2ZyNvY="],["icon.svg","sha256-ahL0d0n4GoKTKOxPkLS3wFuIZEIc+qM2wXfsgCZxiRc="],["index.html","sha256-UT7C7Khjue889NHOwtMdHbK+YM5P0bH86NoPw2u6Ibw="],["licenses/fontsource-cinzel.txt","sha256-9aJCz2itbr0GA7M1mnTFk8oIAximgQNb5SlrosawSuY="],["licenses/fontsource-crimson-pro.txt","sha256-o2mYwnPukE5jA5Ifzp2i/knJa0LPsLwbcN6cO1hUakE="],["licenses/fontsource-vazirmatn.txt","sha256-5vTOe2yDDVolpPisd3wmfNfTwYC8KnFQylfLubKAxLc="],["licenses/index.txt","sha256-KZDom7PQOaAF69DI6tVznWtoWJEqm5qCBo27sFuynQI="],["licenses/three.txt","sha256-v+EZ6k/UE/X3yj/NY62wxKBz7Tnaov59Pmt2niEnJgE="],["manifest.webmanifest","sha256-sHtYBzbcbAu7aBWJbHz5+yrb7CBUN5yqJkfpUhSIX/I="],["materials/bark_brown_02_arm_1k.jpg","sha256-a9htN7O5tAzDCktmHjguxB+nRjqLEUT/RHCLGfpnWvE="],["materials/bark_brown_02_diff_1k.jpg","sha256-kg+gvtDJ14wdUw6ZeVETr9Uy19t0beRA9KhdfIPtDxo="],["materials/bark_brown_02_nor_gl_1k.jpg","sha256-DV5pHorYvNCTo1h4h/2iprSpSLVwik8lb3kZWExuuFc="],["materials/brown_mud_02_arm_1k.jpg","sha256-50fujqTjyjiqogrOoVJLJCwLUAq7k3csWjGsoRIlnwk="],["materials/brown_mud_02_diff_1k.jpg","sha256-BYtvEkkzBexrR8tep38BPJ5+WCFrNK83AKPT19ghcy0="],["materials/brown_mud_02_nor_gl_1k.jpg","sha256-nKb2jSVZnJi6XllN8iH1ZT2T+s7aG6JqC6uxFD6MYV8="],["materials/cobblestone_floor_01_arm_1k.jpg","sha256-vJD9C9XMJoUBh0vPKHMUyGlRLoIAhdgr6emU1HiL5T0="],["materials/cobblestone_floor_01_diff_1k.jpg","sha256-djDWpZUByrTSKVsr5HutiSuNrkmJW0vua8Jv1FxCPgU="],["materials/cobblestone_floor_01_nor_gl_1k.jpg","sha256-6KB704/a65KkGbxIKWMYR998A/1lfdMrRPGeJVCk+zU="],["materials/stone_wall_02_arm_1k.jpg","sha256-fqNu+EuChH8TGTV5nb7sPmuKJA6zuC8RKsZuFTMPbr0="],["materials/stone_wall_02_diff_1k.jpg","sha256-VGxREwV1tX2xyWkHZsVd8Z6AvxIr02MPJfgvKDKZj6g="],["materials/stone_wall_02_nor_gl_1k.jpg","sha256-R8TuFoNKdV2kn+r+kgFh2y/VFHvpfdnSTztlnZtGLB4="],["materials/sunset_fairway_1k.hdr","sha256-UNoH1SeyCbkiLzAsHl63S6PcNOTqQiJ2UnIOBnNXgZk="]], "83646809905269ccff54")
