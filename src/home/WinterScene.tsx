import { Snowfall } from './Snowfall'

/** Night sky over snowy mountains, with light snowfall. Purely decorative. */
export function WinterScene() {
  return (
    <div className="winter" aria-hidden="true">
      <svg className="winter-mountains" viewBox="0 0 400 330" preserveAspectRatio="xMidYMax slice">
        <defs>
          <linearGradient id="w-far" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#4a6696" />
            <stop offset="0.7" stopColor="#22365c" />
          </linearGradient>
          <linearGradient id="w-near" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2c4774" />
            <stop offset="0.8" stopColor="#0e1b33" />
          </linearGradient>
          <linearGradient id="w-snow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f2f7ff" />
            <stop offset="1" stopColor="#a9bedf" />
          </linearGradient>
          <linearGradient id="w-ground" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#8aa3c8" />
            <stop offset="0.35" stopColor="#3d5682" />
            <stop offset="1" stopColor="#0c1629" />
          </linearGradient>
          <clipPath id="w-m0"><path d="M-60 330 L-27 284 L6 237 L37 192 L70 150 L98 195 L128 239 L158 282 L190 330Z" /></clipPath>
          <clipPath id="w-m1"><path d="M80 330 L106 275 L134 213 L158 155 L185 95 L212 157 L242 210 L270 270 L300 330Z" /></clipPath>
          <clipPath id="w-m2"><path d="M200 330 L223 278 L250 227 L276 179 L300 130 L331 179 L359 231 L390 278 L420 330Z" /></clipPath>
          <clipPath id="w-m3"><path d="M300 330 L322 279 L347 222 L368 165 L390 110 L416 164 L446 217 L472 271 L500 330Z" /></clipPath>
          <clipPath id="w-m4"><path d="M-90 330 L-62 297 L-34 266 L-6 231 L20 200 L49 236 L75 266 L101 299 L130 330Z" /></clipPath>
          <clipPath id="w-m5"><path d="M30 330 L55 280 L81 231 L104 187 L130 140 L163 184 L201 232 L234 282 L270 330Z" /></clipPath>
          <clipPath id="w-m6"><path d="M170 330 L197 291 L226 255 L253 217 L280 175 L304 217 L332 250 L354 289 L380 330Z" /></clipPath>
          <clipPath id="w-m7"><path d="M300 330 L320 300 L340 261 L359 225 L380 195 L406 229 L430 264 L453 299 L480 330Z" /></clipPath>
        </defs>
        <g className="winter-far">
        <g clipPath="url(#w-m0)"><path d="M-60 330 L-27 284 L6 237 L37 192 L70 150 L98 195 L128 239 L158 282 L190 330Z" fill="url(#w-far)" /><path d="M70 150 L98 195 L128 239 L158 282 L190 330 L88 330 L79 240Z" fill="#050c1c" opacity="0.28" /><path d="M70 150 L106 204 L87 201 L68 216 L50 199 L31 204Z" fill="url(#w-snow)" /><path d="M70 150 L98 195 L128 239 L158 282 L190 330 L88 330 L79 240Z" fill="#0a1630" opacity="0.22" /></g>
        <g clipPath="url(#w-m1)"><path d="M80 330 L106 275 L134 213 L158 155 L185 95 L212 157 L242 210 L270 270 L300 330Z" fill="url(#w-far)" /><path d="M185 95 L212 157 L242 210 L270 270 L300 330 L202 330 L194 212Z" fill="#050c1c" opacity="0.28" /><path d="M185 95 L217 161 L202 155 L186 171 L171 155 L156 161Z" fill="url(#w-snow)" /><path d="M185 95 L212 157 L242 210 L270 270 L300 330 L202 330 L194 212Z" fill="#0a1630" opacity="0.22" /></g>
        <g clipPath="url(#w-m2)"><path d="M200 330 L223 278 L250 227 L276 179 L300 130 L331 179 L359 231 L390 278 L420 330Z" fill="url(#w-far)" /><path d="M300 130 L331 179 L359 231 L390 278 L420 330 L318 330 L309 230Z" fill="#050c1c" opacity="0.28" /><path d="M300 130 L336 190 L320 186 L303 202 L286 184 L270 190Z" fill="url(#w-snow)" /><path d="M300 130 L331 179 L359 231 L390 278 L420 330 L318 330 L309 230Z" fill="#0a1630" opacity="0.22" /></g>
        <g clipPath="url(#w-m3)"><path d="M300 330 L322 279 L347 222 L368 165 L390 110 L416 164 L446 217 L472 271 L500 330Z" fill="url(#w-far)" /><path d="M390 110 L416 164 L446 217 L472 271 L500 330 L406 330 L398 220Z" fill="#050c1c" opacity="0.28" /><path d="M390 110 L423 176 L408 171 L393 188 L378 170 L363 176Z" fill="url(#w-snow)" /><path d="M390 110 L416 164 L446 217 L472 271 L500 330 L406 330 L398 220Z" fill="#0a1630" opacity="0.22" /></g>
        </g>
        <g className="winter-near">
        <g clipPath="url(#w-m4)"><path d="M-90 330 L-62 297 L-34 266 L-6 231 L20 200 L49 236 L75 266 L101 299 L130 330Z" fill="url(#w-near)" /><path d="M20 200 L49 236 L75 266 L101 299 L130 330 L36 330 L28 265Z" fill="#050c1c" opacity="0.28" /><path d="M20 200 L48 232 L34 226 L20 245 L6 227 L-8 232Z" fill="url(#w-snow)" /><path d="M20 200 L49 236 L75 266 L101 299 L130 330 L36 330 L28 265Z" fill="#0a1630" opacity="0.22" /></g>
        <g clipPath="url(#w-m5)"><path d="M30 330 L55 280 L81 231 L104 187 L130 140 L163 184 L201 232 L234 282 L270 330Z" fill="url(#w-near)" /><path d="M130 140 L163 184 L201 232 L234 282 L270 330 L151 330 L140 235Z" fill="#050c1c" opacity="0.28" /><path d="M130 140 L168 191 L152 187 L135 201 L119 185 L103 191Z" fill="url(#w-snow)" /><path d="M130 140 L163 184 L201 232 L234 282 L270 330 L151 330 L140 235Z" fill="#0a1630" opacity="0.22" /></g>
        <g clipPath="url(#w-m6)"><path d="M170 330 L197 291 L226 255 L253 217 L280 175 L304 217 L332 250 L354 289 L380 330Z" fill="url(#w-near)" /><path d="M280 175 L304 217 L332 250 L354 289 L380 330 L295 330 L288 252Z" fill="#050c1c" opacity="0.28" /><path d="M280 175 L305 214 L292 208 L279 225 L266 210 L252 214Z" fill="url(#w-snow)" /><path d="M280 175 L304 217 L332 250 L354 289 L380 330 L295 330 L288 252Z" fill="#0a1630" opacity="0.22" /></g>
        <g clipPath="url(#w-m7)"><path d="M300 330 L320 300 L340 261 L359 225 L380 195 L406 229 L430 264 L453 299 L480 330Z" fill="url(#w-near)" /><path d="M380 195 L406 229 L430 264 L453 299 L480 330 L395 330 L388 262Z" fill="#050c1c" opacity="0.28" /><path d="M380 195 L405 229 L394 223 L382 241 L371 223 L360 229Z" fill="url(#w-snow)" /><path d="M380 195 L406 229 L430 264 L453 299 L480 330 L395 330 L388 262Z" fill="#0a1630" opacity="0.22" /></g>
        </g>
        {/* snowy foreground */}
        <path d="M0 300 C60 286 120 292 190 289 C260 286 330 280 400 292 V330 H0Z" fill="url(#w-ground)" />
      </svg>
      <div className="winter-snow winter-snow-1" />
      <Snowfall />
    </div>
  )
}
