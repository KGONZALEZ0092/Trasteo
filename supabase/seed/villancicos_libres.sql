-- Trasteo · Añade villancicos de dominio público con letra y acordes.
-- Solo AÑADE: no borra ni cambia ninguna canción. Si un villancico ya existe (mismo slug), se salta.
-- Ejecutar en Supabase › SQL Editor. Todo va en una transacción: si algo falla, no cambia nada.
begin;
-- El disparador de comprobación de envíos es para las canciones que suben los usuarios: se pausa solo durante esta carga.
alter table public.songs disable trigger user;
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) select $t$villancico-tradicional/ay-del-chiquirritin$t$, $t$Villancico tradicional$t$, $t$Ay del chiquirritín$t$, $t$https://trasteo.app/cancion/villancico-tradicional/ay-del-chiquirritin/$t$, '2026-12-26T12:00:00+00:00', $t$G               D7            G
Ay del chiquirritín, chiquirriquitín,
               D7
metidito entre pajas;
G               D7            G
ay del chiquirritín, chiquirriquitín,
               D7       G
queridín, queridito del alma.

G                   D7
Entre un buey y una mula
          G
Dios ha nacido,
                D7
y en un pobre pesebre
           G
lo han recogido.

G               D7            G
Ay del chiquirritín, chiquirriquitín,
               D7
metidito entre pajas;
G               D7            G
ay del chiquirritín, chiquirriquitín,
               D7       G
queridín, queridito del alma.

G              D7
Por debajo del arco
         G
del portalico
                D7
se descubre a María,
          G
José y el Niño.

G               D7            G
Ay del chiquirritín, chiquirriquitín,
               D7
metidito entre pajas;
G               D7            G
ay del chiquirritín, chiquirriquitín,
               D7       G
queridín, queridito del alma.$t$, 'Trasteo', false where not exists (select 1 from public.songs where slug = $t$villancico-tradicional/ay-del-chiquirritin$t$);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) select $t$villancico-tradicional/los-pastores-a-belen$t$, $t$Villancico tradicional$t$, $t$Los pastores a Belén$t$, $t$https://trasteo.app/cancion/villancico-tradicional/los-pastores-a-belen/$t$, '2026-12-26T12:00:00+00:00', $t$C                G7
Los pastores a Belén
            C
corren presurosos;
                  G7
llevan de tanto correr
            C
los zapatos rotos.

F                C
Ay, ay, ay, qué alegres van,
G7                  C
ay, ay, ay, si volverán,
con la pan, pan, pan, con la de, de, de,
       G7                          C
con la pan, con la de, con la pandereta
F          G7    C
y las castañuelas.

C                G7
Los pastores a Belén
            C
corren presurosos;
                  G7
llevan de tanto correr
            C
los zapatos rotos.

F                C
Ay, ay, ay, qué alegres van,
G7                  C
ay, ay, ay, si volverán,
con la pan, pan, pan, con la de, de, de,
       G7                          C
con la pan, con la de, con la pandereta
F          G7    C
y las castañuelas.$t$, 'Trasteo', false where not exists (select 1 from public.songs where slug = $t$villancico-tradicional/los-pastores-a-belen$t$);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) select $t$villancico-tradicional/madre-en-la-puerta-hay-un-nino$t$, $t$Villancico tradicional$t$, $t$Madre, en la puerta hay un niño$t$, $t$https://trasteo.app/cancion/villancico-tradicional/madre-en-la-puerta-hay-un-nino/$t$, '2026-12-26T12:00:00+00:00', $t$Am
Madre, en la puerta hay un niño
                       E7
más hermoso que el sol bello;
diciendo que tiene frío,
                      Am
porque viene medio en cueros.

A7                             Dm
Pues dile que entre, se calentará,
               Am                   E7
porque en esta tierra ya no hay caridad.
A7                             Dm
Pues dile que entre, se calentará,
               Am        E7         Am
porque en esta tierra ya no hay caridad.

Am
Entró el niño y se sentó,
                   E7
y mientras se calentaba,
le preguntó la patrona
                       Am
de qué tierra y de qué patria.

A7                                 Dm
Mi padre es del cielo, mi madre también,
             Am              E7
yo bajé a la tierra para padecer.
A7                                 Dm
Mi padre es del cielo, mi madre también,
             Am     E7       Am
yo bajé a la tierra para padecer.$t$, 'Trasteo', false where not exists (select 1 from public.songs where slug = $t$villancico-tradicional/madre-en-la-puerta-hay-un-nino$t$);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) select $t$villancico-tradicional/a-la-nanita-nana$t$, $t$Villancico tradicional$t$, $t$A la nanita nana$t$, $t$https://trasteo.app/cancion/villancico-tradicional/a-la-nanita-nana/$t$, '2026-12-26T12:00:00+00:00', $t$Am                E7                Am
A la nanita nana, nanita ea, nanita ea,
               E7                          Am
mi Jesús tiene sueño, bendito sea, bendito sea.
Am                E7                Am
A la nanita nana, nanita ea, nanita ea,
               E7                          Am
mi Jesús tiene sueño, bendito sea, bendito sea.

C                      G7        C
Fuentecilla que corres clara y sonora,
                   G7             C
ruiseñor que en la selva cantando lloras,
Am                           E7
callad mientras la cuna se balancea,
                         Am
a la nanita nana, nanita ea.

Am                E7                Am
A la nanita nana, nanita ea, nanita ea,
               E7                          Am
mi Jesús tiene sueño, bendito sea, bendito sea.$t$, 'Trasteo', false where not exists (select 1 from public.songs where slug = $t$villancico-tradicional/a-la-nanita-nana$t$);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) select $t$tradicional-colombia/tutaina$t$, $t$Tradicional (Colombia)$t$, $t$Tutaina$t$, $t$https://trasteo.app/cancion/tradicional-colombia/tutaina/$t$, '2026-12-26T12:00:00+00:00', $t$G                 D7
Los pastores de Belén
                   G
vienen a adorar al Niño;
                  D7
la Virgen y San José
                  G
los reciben con cariño.

C              G
Tutaina, tuturumá,
               D7
tutaina, tuturumaina,
C              G
tutaina, tuturumá,
                 D7    G
turumá, tutaina, tuturumaina.

G                    D7
Tres reyes vienen también
                      G
con incienso, mirra y oro,
                     D7
a ofrendar a Dios su bien
                     G
como el más grande tesoro.

C              G
Tutaina, tuturumá,
               D7
tutaina, tuturumaina,
C              G
tutaina, tuturumá,
                 D7    G
turumá, tutaina, tuturumaina.$t$, 'Trasteo', false where not exists (select 1 from public.songs where slug = $t$tradicional-colombia/tutaina$t$);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) select $t$villancico-j-f-wade-s-xviii/adeste-fideles$t$, $t$Villancico (J. F. Wade, s. XVIII)$t$, $t$Adeste fideles$t$, $t$https://trasteo.app/cancion/villancico-j-f-wade-s-xviii/adeste-fideles/$t$, '2026-12-26T12:00:00+00:00', $t$G        D      G        D
Adeste fideles, laeti triumphantes,
Em        D    A7     D
venite, venite in Bethlehem.
G       D    G         C
Natum videte Regem angelorum.
G         D      G         D
Venite adoremus, venite adoremus,
G         C     G D G
venite adoremus Dominum.

G             D      G         D
Venid, fieles todos, a Belén vayamos,
Em           D       A7            D
de gozo triunfantes, henchidos de amor,
G               D      G            C
y al Rey de los cielos contemplar podremos.
G         D      G         D
Venid, adoremos, venid, adoremos,
G         C     G             D  G
venid, adoremos a Cristo el Señor.

G              D         G             D
O come, all ye faithful, joyful and triumphant,
Em           D       A7       D
O come ye, O come ye to Bethlehem;
G          D         G                C
come and behold him, born the King of angels;
G               D         G               D
O come, let us adore him, O come, let us adore him,
G               C         G      D   G
O come, let us adore him, Christ the Lord.$t$, 'Trasteo', false where not exists (select 1 from public.songs where slug = $t$villancico-j-f-wade-s-xviii/adeste-fideles$t$);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) select $t$tradicional-gales/deck-the-halls$t$, $t$Tradicional (Gales)$t$, $t$Deck the Halls$t$, $t$https://trasteo.app/cancion/tradicional-gales/deck-the-halls/$t$, '2026-12-26T12:00:00+00:00', $t$G
Deck the halls with boughs of holly,
D7          G   D7    G
fa-la-la-la-la, la-la-la-la.
G
'Tis the season to be jolly,
D7          G   D7    G
fa-la-la-la-la, la-la-la-la.
D              G     D
Don we now our gay apparel,
G         Em        A7    D
fa-la-la, la-la-la, la-la-la.
G
Troll the ancient Yuletide carol,
C           G   D7    G
fa-la-la-la-la, la-la-la-la.

G
See the blazing Yule before us,
D7          G   D7    G
fa-la-la-la-la, la-la-la-la.
G
Strike the harp and join the chorus,
D7          G   D7    G
fa-la-la-la-la, la-la-la-la.
D            G     D
Follow me in merry measure,
G         Em        A7    D
fa-la-la, la-la-la, la-la-la,
G
while I tell of Yuletide treasure,
C           G   D7    G
fa-la-la-la-la, la-la-la-la.

G
Fast away the old year passes,
D7          G   D7    G
fa-la-la-la-la, la-la-la-la.
G
Hail the new, ye lads and lasses,
D7          G   D7    G
fa-la-la-la-la, la-la-la-la.
D               G     D
Sing we joyous, all together,
G         Em        A7    D
fa-la-la, la-la-la, la-la-la,
G
heedless of the wind and weather,
C           G   D7    G
fa-la-la-la-la, la-la-la-la.$t$, 'Trasteo', false where not exists (select 1 from public.songs where slug = $t$tradicional-gales/deck-the-halls$t$);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) select $t$tradicional-inglaterra/we-wish-you-a-merry-christmas$t$, $t$Tradicional (Inglaterra)$t$, $t$We Wish You a Merry Christmas$t$, $t$https://trasteo.app/cancion/tradicional-inglaterra/we-wish-you-a-merry-christmas/$t$, '2026-12-26T12:00:00+00:00', $t$G                   C
We wish you a merry Christmas,
A7                  D
we wish you a merry Christmas,
B7                  Em
we wish you a merry Christmas
      C     D7  G
and a happy New Year.
G               D
Good tidings we bring
   A7           D
to you and your kin;
G                   D
we wish you a merry Christmas
      C     D7  G
and a happy New Year.

G                       C
Oh, bring us some figgy pudding,
A7                      D
oh, bring us some figgy pudding,
B7                      Em
oh, bring us some figgy pudding
    C        D7    G
and bring it right here.
G               D
Good tidings we bring
   A7           D
to you and your kin;
G                   D
we wish you a merry Christmas
      C     D7  G
and a happy New Year.

G                    C
We won't go until we get some,
A7                   D
we won't go until we get some,
B7                   Em
we won't go until we get some,
   C        D7    G
so bring it right here.
G               D
Good tidings we bring
   A7           D
to you and your kin;
G                   D
we wish you a merry Christmas
      C     D7  G
and a happy New Year.$t$, 'Trasteo', false where not exists (select 1 from public.songs where slug = $t$tradicional-inglaterra/we-wish-you-a-merry-christmas$t$);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) select $t$isaac-watts-1719/joy-to-the-world$t$, $t$Isaac Watts (1719)$t$, $t$Joy to the World$t$, $t$https://trasteo.app/cancion/isaac-watts-1719/joy-to-the-world/$t$, '2026-12-26T12:00:00+00:00', $t$D          A          D
Joy to the world, the Lord is come!
    G       A         D
Let earth receive her King;
let every heart prepare him room,
and heaven and nature sing,
    A
and heaven and nature sing,
    D           G       D   A      D
and heaven, and heaven, and nature sing.

D          A          D
Joy to the earth, the Savior reigns!
    G         A       D
Let men their songs employ;
while fields and floods, rocks, hills, and plains
repeat the sounding joy,
  A
repeat the sounding joy,
  D       G    D   A        D
repeat, repeat the sounding joy.

D            A          D
He rules the world with truth and grace,
    G         A       D
and makes the nations prove
the glories of his righteousness,
and wonders of his love,
    A
and wonders of his love,
    D        G  D    A      D
and wonders, wonders of his love.$t$, 'Trasteo', false where not exists (select 1 from public.songs where slug = $t$isaac-watts-1719/joy-to-the-world$t$);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) select $t$charles-wesley-1739/hark-the-herald-angels-sing$t$, $t$Charles Wesley (1739)$t$, $t$Hark! The Herald Angels Sing$t$, $t$https://trasteo.app/cancion/charles-wesley-1739/hark-the-herald-angels-sing/$t$, '2026-12-26T12:00:00+00:00', $t$G         D      G      C
Hark! the herald angels sing,
G      D      G       D
"Glory to the newborn King;
G        Em         A7    D
peace on earth, and mercy mild,
Em      A7      D    A7   D
God and sinners reconciled!"
G                       C
Joyful, all ye nations, rise,
G                C
join the triumph of the skies;
C         Am    D       G
with th'angelic host proclaim,
           Am      D     G
"Christ is born in Bethlehem!"
C         Am     D      G
Hark! the herald angels sing,
       Am     D       G
"Glory to the newborn King!"

G          D       G       C
Christ, by highest heaven adored;
G           D   G       D
Christ, the everlasting Lord;
G       Em     A7       D
late in time behold him come,
Em        A7   D        A7  D
offspring of a virgin's womb.
G                           C
Veiled in flesh the Godhead see;
G                 C
hail th'incarnate Deity,
C            Am    D        G
pleased with us in flesh to dwell,
       Am    D   G
Jesus, our Emmanuel.
C         Am     D      G
Hark! the herald angels sing,
       Am     D       G
"Glory to the newborn King!"$t$, 'Trasteo', false where not exists (select 1 from public.songs where slug = $t$charles-wesley-1739/hark-the-herald-angels-sing$t$);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) select $t$tradicional-inglaterra/the-first-noel$t$, $t$Tradicional (Inglaterra)$t$, $t$The First Noel$t$, $t$https://trasteo.app/cancion/tradicional-inglaterra/the-first-noel/$t$, '2026-12-26T12:00:00+00:00', $t$D           A      G         D
The first Noel the angel did say
G      D            G            A              D
was to certain poor shepherds in fields as they lay;
                     A   G             D
in fields where they lay keeping their sheep,
G    D             G          A      D
on a cold winter's night that was so deep.
  A     G     A     D
Noel, Noel, Noel, Noel,
G           D       G A D
born is the King of Israel.

D              A   G     D
They looked up and saw a star
G       D           G           A
shining in the east beyond them far,
                    A    G     D
and to the earth it gave great light,
G         D         G    A       D
and so it continued both day and night.
  A     G     A     D
Noel, Noel, Noel, Noel,
G           D       G A D
born is the King of Israel.

D                A  G         D
And by the light of that same star
G          D             G       A
three wise men came from country far;
                   A   G       D
to seek for a king was their intent,
G                 D    G        A  D
and to follow the star wherever it went.
  A     G     A     D
Noel, Noel, Noel, Noel,
G           D       G A D
born is the King of Israel.$t$, 'Trasteo', false where not exists (select 1 from public.songs where slug = $t$tradicional-inglaterra/the-first-noel$t$);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) select $t$tradicional-inglaterra/god-rest-ye-merry-gentlemen$t$, $t$Tradicional (Inglaterra)$t$, $t$God Rest Ye Merry, Gentlemen$t$, $t$https://trasteo.app/cancion/tradicional-inglaterra/god-rest-ye-merry-gentlemen/$t$, '2026-12-26T12:00:00+00:00', $t$Em
God rest ye merry, gentlemen,
    C              B7
let nothing you dismay,
  Em
remember Christ our Savior
    C                 B7
was born on Christmas Day,
   Am
to save us all from Satan's power
     D             G
when we were gone astray.
  Em         D           G
O tidings of comfort and joy,
            B7
comfort and joy,
  Em         D           Em
O tidings of comfort and joy.

Em
In Bethlehem, in Israel,
     C                B7
this blessed Babe was born,
    Em
and laid within a manger
     C            B7
upon this blessed morn;
    Am
the which his mother Mary
    D               G
did nothing take in scorn.
  Em         D           G
O tidings of comfort and joy,
            B7
comfort and joy,
  Em         D           Em
O tidings of comfort and joy.

Em
From God our heavenly Father
  C             B7
a blessed angel came;
    Em
and unto certain shepherds
        C              B7
brought tidings of the same:
    Am
how that in Bethlehem was born
    D             G
the Son of God by name.
  Em         D           G
O tidings of comfort and joy,
            B7
comfort and joy,
  Em         D           Em
O tidings of comfort and joy.$t$, 'Trasteo', false where not exists (select 1 from public.songs where slug = $t$tradicional-inglaterra/god-rest-ye-merry-gentlemen$t$);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) select $t$phillips-brooks-1868/o-little-town-of-bethlehem$t$, $t$Phillips Brooks (1868)$t$, $t$O Little Town of Bethlehem$t$, $t$https://trasteo.app/cancion/phillips-brooks-1868/o-little-town-of-bethlehem/$t$, '2026-12-26T12:00:00+00:00', $t$G                Em    G
O little town of Bethlehem,
    D7                G
how still we see thee lie!
                   Em        G
Above thy deep and dreamless sleep
    D7              G
the silent stars go by;
                        Em
yet in thy dark streets shineth
    Am  D       G
the everlasting Light;
                       Em      G
the hopes and fears of all the years
    D7            G
are met in thee tonight.

G                     Em G
For Christ is born of Ma ry,
    D7            G
and gathered all above,
                         Em     G
while mortals sleep, the angels keep
      D7                 G
their watch of wondering love.
                   Em
O morning stars, together
   Am        D    G
proclaim the holy birth,
                    Em      G
and praises sing to God the King,
    D7              G
and peace to men on earth!$t$, 'Trasteo', false where not exists (select 1 from public.songs where slug = $t$phillips-brooks-1868/o-little-town-of-bethlehem$t$);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) select $t$tradicional-ee-uu-1885/away-in-a-manger$t$, $t$Tradicional (EE. UU., 1885)$t$, $t$Away in a Manger$t$, $t$https://trasteo.app/cancion/tradicional-ee-uu-1885/away-in-a-manger/$t$, '2026-12-26T12:00:00+00:00', $t$G                    C          G
Away in a manger, no crib for a bed,
                           D7             G
the little Lord Jesus laid down his sweet head.
                            C             G
The stars in the sky looked down where he lay,
    C           G       D7           G
the little Lord Jesus, asleep on the hay.

G                          C     G
The cattle are lowing, the baby awakes,
                          D7        G
but little Lord Jesus, no crying he makes;
                              C             G
I love thee, Lord Jesus, look down from the sky
    C          G           D7         G
and stay by my cradle till morning is nigh.

G                         C           G
Be near me, Lord Jesus, I ask thee to stay
                         D7         G
close by me forever, and love me, I pray;
                               C          G
bless all the dear children in thy tender care,
    C          G         D7             G
and fit us for heaven to live with thee there.$t$, 'Trasteo', false where not exists (select 1 from public.songs where slug = $t$tradicional-ee-uu-1885/away-in-a-manger$t$);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) select $t$tradicional-francia/angels-we-have-heard-on-high$t$, $t$Tradicional (Francia)$t$, $t$Angels We Have Heard on High$t$, $t$https://trasteo.app/cancion/tradicional-francia/angels-we-have-heard-on-high/$t$, '2026-12-26T12:00:00+00:00', $t$G              D        G
Angels we have heard on high,
                D        G
sweetly singing o'er the plains,
                  D    G
and the mountains in reply
              D      G
echoing their joyous strains.
G  Em C  D    G  C   D G
Glori a, in excelsis Deo!
G  Em C  D    G  C   D G
Glori a, in excelsis Deo!

G                   D   G
Shepherds, why this jubilee?
                D          G
Why your joyous strains prolong?
                  D       G
What the gladsome tidings be
                   D        G
which inspire your heavenly song?
G  Em C  D    G  C   D G
Glori a, in excelsis Deo!
G  Em C  D    G  C   D G
Glori a, in excelsis Deo!

G             D       G
Come to Bethlehem and see
                    D      G
him whose birth the angels sing;
               D      G
come, adore on bended knee
                     D       G
Christ the Lord, the newborn King.
G  Em C  D    G  C   D G
Glori a, in excelsis Deo!
G  Em C  D    G  C   D G
Glori a, in excelsis Deo!$t$, 'Trasteo', false where not exists (select 1 from public.songs where slug = $t$tradicional-francia/angels-we-have-heard-on-high$t$);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) select $t$john-mason-neale-1853/good-king-wenceslas$t$, $t$John Mason Neale (1853)$t$, $t$Good King Wenceslas$t$, $t$https://trasteo.app/cancion/john-mason-neale-1853/good-king-wenceslas/$t$, '2026-12-26T12:00:00+00:00', $t$G
Good King Wenceslas looked out
C      D        G
on the feast of Stephen,
G
when the snow lay round about,
C        D         G
deep and crisp and even;
G
brightly shone the moon that night,
D                    G
though the frost was cruel,
Em     D        Em      D
when a poor man came in sight,
G         C      D G
gathering winter fuel.

G
"Hither, page, and stand by me,
C       D           G
if thou know'st it, telling,
G
yonder peasant, who is he?
C         D        G
Where and what his dwelling?"
G
"Sire, he lives a good league hence,
D              G
underneath the mountain,
Em     D          Em     D
right against the forest fence,
G        C      D   G
by Saint Agnes' fountain."$t$, 'Trasteo', false where not exists (select 1 from public.songs where slug = $t$john-mason-neale-1853/good-king-wenceslas$t$);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) select $t$john-henry-hopkins-1857/we-three-kings$t$, $t$John Henry Hopkins (1857)$t$, $t$We Three Kings$t$, $t$https://trasteo.app/cancion/john-henry-hopkins-1857/we-three-kings/$t$, '2026-12-26T12:00:00+00:00', $t$Em                B7     Em
We three kings of Orient are,
                    B7     Em
bearing gifts we traverse afar,
D         G         D        G
field and fountain, moor and mountain,
Am        B7     Em
following yonder star.
D G               C       G
O star of wonder, star of night,
                C      G
star with royal beauty bright,
         D        C        G
westward leading, still proceeding,
         C      G
guide us to thy perfect light.

Em             B7          Em
Born a King on Bethlehem's plain,
                B7         Em
gold I bring to crown him again,
D       G     D       G
King forever, ceasing never,
Am   B7        Em
over us all to reign.
D G               C       G
O star of wonder, star of night,
                C      G
star with royal beauty bright,
         D        C        G
westward leading, still proceeding,
         C      G
guide us to thy perfect light.$t$, 'Trasteo', false where not exists (select 1 from public.songs where slug = $t$john-henry-hopkins-1857/we-three-kings$t$);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) select $t$edmund-sears-1849/it-came-upon-the-midnight-clear$t$, $t$Edmund Sears (1849)$t$, $t$It Came Upon the Midnight Clear$t$, $t$https://trasteo.app/cancion/edmund-sears-1849/it-came-upon-the-midnight-clear/$t$, '2026-12-26T12:00:00+00:00', $t$C                F        C
It came upon the midnight clear,
              Dm      G7
that glorious song of old,
     C              F        C
from angels bending near the earth
   F           G7       C
to touch their harps of gold:
 E7                       Am
"Peace on the earth, good will to men,
     D7                    G7
from heaven's all-gracious King."
    C               F         C
The world in solemn stillness lay
   F        G7     C
to hear the angels sing.

C                        F          C
Still through the cloven skies they come
              Dm      G7
with peaceful wings unfurled,
    C                    F     C
and still their heavenly music floats
     F       G7    C
o'er all the weary world;
 E7               Am
above its sad and lowly plains
     D7               G7
they bend on hovering wing,
    C             F     C
and ever o'er its Babel sounds
    F       G7     C
the blessed angels sing.$t$, 'Trasteo', false where not exists (select 1 from public.songs where slug = $t$edmund-sears-1849/it-came-upon-the-midnight-clear$t$);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) select $t$ernst-anschutz-1824/o-tannenbaum-o-christmas-tree$t$, $t$Ernst Anschütz (1824)$t$, $t$O Tannenbaum (O Christmas Tree)$t$, $t$https://trasteo.app/cancion/ernst-anschutz-1824/o-tannenbaum-o-christmas-tree/$t$, '2026-12-26T12:00:00+00:00', $t$G               D7    G
O Tannenbaum, o Tannenbaum,
                    D7  G
wie treu sind deine Blätter!
                        D7    G
Du grünst nicht nur zur Sommerzeit,
                      D7      G
nein, auch im Winter, wenn es schneit.
                D7    G
O Tannenbaum, o Tannenbaum,
                    D7  G
wie treu sind deine Blätter!

G                   D7        G
O Christmas tree, O Christmas tree,
                       D7  G
how steadfast are your branches!
                         D7       G
Your boughs are green in summer's clime
                         D7    G
and through the snows of wintertime.
                    D7        G
O Christmas tree, O Christmas tree,
                       D7  G
how steadfast are your branches!$t$, 'Trasteo', false where not exists (select 1 from public.songs where slug = $t$ernst-anschutz-1824/o-tannenbaum-o-christmas-tree$t$);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) select $t$benjamin-hanby-1864/up-on-the-housetop$t$, $t$Benjamin Hanby (1864)$t$, $t$Up on the Housetop$t$, $t$https://trasteo.app/cancion/benjamin-hanby-1864/up-on-the-housetop/$t$, '2026-12-26T12:00:00+00:00', $t$G                  C        G
Up on the housetop reindeer pause,
                   D7
out jumps good old Santa Claus;
G                             C       G
down through the chimney with lots of toys,
                         D7        G
all for the little ones, Christmas joys.
C           G
Ho, ho, ho! Who wouldn't go?
D7          G
Ho, ho, ho! Who wouldn't go?
                    C             G
Up on the housetop, click, click, click,
                              D7         G
down through the chimney with good Saint Nick.

G                           C      G
First comes the stocking of little Nell;
                D7
oh, dear Santa, fill it well;
G                     C          G
give her a dolly that laughs and cries,
                       D7       G
one that will open and shut her eyes.
C           G
Ho, ho, ho! Who wouldn't go?
D7          G
Ho, ho, ho! Who wouldn't go?
                    C             G
Up on the housetop, click, click, click,
                              D7         G
down through the chimney with good Saint Nick.$t$, 'Trasteo', false where not exists (select 1 from public.songs where slug = $t$benjamin-hanby-1864/up-on-the-housetop$t$);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) select $t$emily-huntington-miller-1865/jolly-old-saint-nicholas$t$, $t$Emily Huntington Miller (1865)$t$, $t$Jolly Old Saint Nicholas$t$, $t$https://trasteo.app/cancion/emily-huntington-miller-1865/jolly-old-saint-nicholas/$t$, '2026-12-26T12:00:00+00:00', $t$G               D
Jolly old Saint Nicholas,
Em        B7       Em
lean your ear this way!
C                G
Don't you tell a single soul
A7                D
what I'm going to say;
G                D
Christmas Eve is coming soon;
Em       B7       Em
now, you dear old man,
C                   G
whisper what you'll bring to me;
D7             G
tell me if you can.

G                 D
When the clock is striking twelve,
Em       B7    Em
when I'm fast asleep,
C                G
down the chimney broad and black,
A7                    D
with your pack you'll creep;
G                 D
all the stockings you will find
Em      B7   Em
hanging in a row;
C                G
mine will be the shortest one,
D7                G
you'll be sure to know.$t$, 'Trasteo', false where not exists (select 1 from public.songs where slug = $t$emily-huntington-miller-1865/jolly-old-saint-nicholas$t$);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) select $t$william-chatterton-dix-1865/what-child-is-this$t$, $t$William Chatterton Dix (1865)$t$, $t$What Child Is This?$t$, $t$https://trasteo.app/cancion/william-chatterton-dix-1865/what-child-is-this/$t$, '2026-12-26T12:00:00+00:00', $t$Em            G          D       Bm
What child is this, who, laid to rest,
   Em     C      B7
on Mary's lap is sleeping?
Em          G          D       Bm
Whom angels greet with anthems sweet,
      Em        B7        Em
while shepherds watch are keeping?
G             D          Bm
This, this is Christ the King,
     Em        C         B7
whom shepherds guard and angels sing;
G               D         Bm
haste, haste to bring him laud,
    Em        B7     Em
the babe, the son of Mary.

Em          G       D      Bm
Why lies he in such mean estate
      Em     C       B7
where ox and ass are feeding?
Em               G         D       Bm
Good Christians, fear, for sinners here
    Em     B7      Em
the silent Word is pleading.
G                  D          Bm
Nails, spear shall pierce him through,
    Em       C         B7
the cross be borne for me, for you.
G              D         Bm
Hail, hail the Word made flesh,
    Em        B7     Em
the babe, the son of Mary.$t$, 'Trasteo', false where not exists (select 1 from public.songs where slug = $t$william-chatterton-dix-1865/what-child-is-this$t$);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) select $t$espiritual-afroamericano/go-tell-it-on-the-mountain$t$, $t$Espiritual afroamericano$t$, $t$Go Tell It on the Mountain$t$, $t$https://trasteo.app/cancion/espiritual-afroamericano/go-tell-it-on-the-mountain/$t$, '2026-12-26T12:00:00+00:00', $t$G
Go, tell it on the mountain,
C                  G
over the hills and everywhere;
                   Em
go, tell it on the mountain
     A7    D7        G
that Jesus Christ is born.

G                          C
While shepherds kept their watching
     G
o'er silent flocks by night,
  G                    C
behold, throughout the heavens
      A7           D7
there shone a holy light.

G
Go, tell it on the mountain,
C                  G
over the hills and everywhere;
                   Em
go, tell it on the mountain
     A7    D7        G
that Jesus Christ is born.

G                        C
The shepherds feared and trembled
     G
when lo! above the earth
     G             C
rang out the angel chorus
     A7                  D7
that hailed our Savior's birth.

G
Go, tell it on the mountain,
C                  G
over the hills and everywhere;
                   Em
go, tell it on the mountain
     A7    D7        G
that Jesus Christ is born.

G               C
Down in a lowly manger
    G
the humble Christ was born,
    G              C
and God sent us salvation
     A7                D7
that blessed Christmas morn.

G
Go, tell it on the mountain,
C                  G
over the hills and everywhere;
                   Em
go, tell it on the mountain
     A7    D7        G
that Jesus Christ is born.$t$, 'Trasteo', false where not exists (select 1 from public.songs where slug = $t$espiritual-afroamericano/go-tell-it-on-the-mountain$t$);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) select $t$adolphe-adam-1847-letra-ingl-j-s-dwight/o-holy-night$t$, $t$Adolphe Adam (1847; letra ingl. J. S. Dwight)$t$, $t$O Holy Night$t$, $t$https://trasteo.app/cancion/adolphe-adam-1847-letra-ingl-j-s-dwight/o-holy-night/$t$, '2026-12-26T12:00:00+00:00', $t$C                 F                  C
O holy night! The stars are brightly shining;
                       G7            C
it is the night of the dear Savior's birth.
                      F             C
Long lay the world in sin and error pining,
          Em             B7            Em
till he appeared and the soul felt its worth.
  G7                                C
A thrill of hope, the weary world rejoices,
    G7                               C
for yonder breaks a new and glorious morn.
Am           Em       Dm       Am
Fall on your knees! O hear the angel voices!
  C       G       F          C          G7
O night divine, O night when Christ was born;
  C       F       C        G7      C
O night divine, O night, O night divine!$t$, 'Trasteo', false where not exists (select 1 from public.songs where slug = $t$adolphe-adam-1847-letra-ingl-j-s-dwight/o-holy-night$t$);
alter table public.songs enable trigger user;
-- Si ya ejecutaste la migración de «canciones revisadas», marca las canciones oficiales como revisadas.
do $d$ begin if exists (select 1 from information_schema.columns where table_schema='public' and table_name='songs' and column_name='reviewed') then update public.songs set reviewed = true where submitted_by_id is null and reviewed = false; end if; end $d$;
commit;
