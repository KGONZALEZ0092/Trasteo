M = {
'7':'number-seven','angles-down':'caret-double-down','arrow-left':'arrow-left','arrow-right':'arrow-right','arrow-up-from-bracket':'export',
'arrows-up-down':'arrows-down-up','ban':'prohibit','bars-staggered':'text-align-left','bell':'bell','bolt':'lightning','book-open':'book-open',
'box':'package','brain':'brain','calendar':'calendar-blank','calendar-check':'calendar-check','calendar-day':'calendar-dot','camera':'camera',
'chalkboard-user':'chalkboard-teacher','champagne-glasses':'champagne','check':'check','chevron-down':'caret-down','chevron-left':'caret-left',
'chevron-right':'caret-right','chevron-up':'caret-up','circle':'circle','circle-check':'check-circle','circle-notch':'circle-notch',
'circle-user':'user-circle','clock':'clock','clone':'copy-simple','cloud-arrow-up':'cloud-arrow-up','code-branch':'git-branch','compact-disc':'disc',
'compress':'arrows-in','copy':'copy','crown':'crown','cube':'cube','download':'download-simple','drum':'drum','drum-steelpan':'cooking-pot',
'ear-listen':'ear','earth-americas':'globe-hemisphere-west','envelope':'envelope','expand':'arrows-out','eye':'eye','eye-slash':'eye-slash',
'fan':'fan','file-arrow-down':'file-arrow-down','fire':'fire','fire-flame-curved':'fire-simple','flag':'flag','flag-checkered':'flag-checkered',
'floppy-disk':'floppy-disk','font':'text-aa','gamepad':'game-controller','gauge-high':'gauge','gear':'gear','gem':'diamond','graduation-cap':'graduation-cap',
'grip-lines':'dots-six','guitar':'guitar','hand':'hand','hand-back-fist':'hand-fist','hand-fist':'hand-fist','hand-holding-heart':'hand-heart',
'hand-pointer':'hand-pointing','hands':'hands-praying','hands-clapping':'hands-clapping','heart':'heart','hourglass-half':'hourglass-medium',
'instagram':'instagram-logo','key':'key','keyboard':'piano-keys','layer-group':'stack','lightbulb':'lightbulb','link':'link','link-slash':'link-break',
'list-ol':'list-numbers','list-ul':'list-bullets','location-crosshairs':'crosshair','lock':'lock','magnifying-glass':'magnifying-glass',
'magnifying-glass-chart':'chart-line-up','masks-theater':'mask-happy','microphone':'microphone','microphone-lines':'microphone-stage','moon':'moon',
'music':'music-notes','note-sticky':'note','palette':'palette','paste':'clipboard','pause':'pause','pen':'pencil-simple','pen-nib':'pen-nib',
'person-walking':'person-simple-walk','play':'play','shield-halved':'shield-check','closed-captioning':'subtitles','plus':'plus','print':'printer','quote-left':'quotes','record-vinyl':'vinyl-record','repeat':'repeat',
'right-left':'arrows-left-right','rotate-left':'arrow-counter-clockwise','rotate-right':'arrow-clockwise','route':'path','ruler-horizontal':'ruler',
'seedling':'plant','shapes':'shapes','share-nodes':'share-network','shuffle':'shuffle','sliders':'sliders-horizontal','spinner':'spinner',
'stairs':'steps','star':'star','stop':'stop','stopwatch':'timer','sun':'sun','table-cells':'grid-four','tag':'tag','thumbs-down':'thumbs-down',
'thumbs-up':'thumbs-up','trash-can':'trash','tree':'tree','trophy':'trophy','umbrella-beach':'umbrella','unlock-keyhole':'lock-key-open',
'upload':'upload-simple','user':'user','user-slash':'user-minus','users':'users','volume-high':'speaker-high','wand-magic-sparkles':'magic-wand',
'wave-square':'wave-square','waveform':'waveform','wind':'wind','xmark':'x','youtube':'youtube-logo',
}

# Genera app/src/ui/styles/icons.css: cada clase fa-* de la app se dibuja con el icono Phosphor equivalente (máscara CSS),
# así el marcado <i class="fa-solid fa-music"> no cambia. Uso:
#   npm pack @phosphor-icons/core && tar xzf phosphor-icons-core-*.tgz   (carpeta package/)
#   python3 tools/icons/fa_to_phosphor.py <ruta a package/assets> app/src/ui/styles/icons.css
import sys, re, urllib.parse
# Batería propia (Phosphor no tiene): mismo estilo, trazo 16 en 256×256.
DRUM = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="none" stroke="#000" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="128" cy="112" rx="88" ry="32"/><path d="M40 112v56c0 17.7 39.4 32 88 32s88-14.3 88-32v-56"/><path d="M72 140v52M184 140v52M128 144v56"/><path d="M80 32l52 72M184 40l-44 64"/></svg>'
FILLED = ['star', 'thumbs-up', 'thumbs-down', 'heart']
def uri(svg):
    svg = re.sub(r'\s+', ' ', svg).replace('"', "'")
    return 'url("data:image/svg+xml,' + urllib.parse.quote(svg, safe=" ='/:;,.-#()") + '")'
if __name__ == '__main__':
    A, out = sys.argv[1].rstrip('/') + '/', sys.argv[2]
    lines = ['/*! Iconos: Phosphor Icons (https://phosphoricons.com), licencia MIT. Copyright (c) 2020-2024 Phosphor Icons.',
             ' * Se concede permiso, libre de cargos, para usar, copiar, modificar y distribuir este software, siempre que se',
             ' * incluya este aviso de copyright y de permiso. EL SOFTWARE SE PROPORCIONA «TAL CUAL», SIN GARANTÍA DE NINGÚN TIPO.',
             ' * Generado por tools/icons/fa_to_phosphor.py: no editar a mano. */',
             '.fa-solid,.fa-regular,.fa-brands{display:inline-block;width:1em;height:1em;vertical-align:-0.125em;line-height:1;font-style:normal;flex-shrink:0}',
             '.fa-solid::before,.fa-regular::before,.fa-brands::before{content:"";display:block;width:100%;height:100%;background:currentColor;-webkit-mask:var(--ph) center/contain no-repeat;mask:var(--ph) center/contain no-repeat}',
             '.fa-spin{animation:fa-spin 1s linear infinite}@keyframes fa-spin{to{transform:rotate(360deg)}}',
             '@media (prefers-reduced-motion: reduce){.fa-spin{animation-duration:3s}}']
    for fa, ph in sorted(M.items()):
        svg = DRUM if fa in ('drum', 'drum-steelpan') else open(A + 'regular/' + ph + '.svg').read()
        lines.append(f'.fa-{fa}{{--ph:{uri(svg)}}}')
    for fa in FILLED:
        lines.append(f'.ph-fill.fa-{fa}{{--ph:{uri(open(A + "fill/" + M[fa] + "-fill.svg").read())}}}')
    open(out, 'w').write('\n'.join(lines) + '\n')
    print(len(M), 'iconos')
