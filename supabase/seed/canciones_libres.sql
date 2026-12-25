-- Trasteo: sustituye las canciones actuales por 50 canciones libres de derechos.
-- Ejecutar en Supabase › SQL Editor. Todo va en una transacción: si algo falla, no cambia nada.
begin;
-- 0) Copia de seguridad dentro de la base de datos (incluye las ocultas). Para recuperarlas: insert into public.songs select * from public.songs_backup_20261224;
create table if not exists public.songs_backup_20261224 as select * from public.songs;
create table if not exists public.song_versions_backup_20261224 as select * from public.song_versions;
alter table public.songs_backup_20261224 enable row level security;
alter table public.song_versions_backup_20261224 enable row level security;
revoke all on public.songs_backup_20261224, public.song_versions_backup_20261224 from anon, authenticated;
-- 1) Borra las canciones actuales y lo que cuelga de ellas.
-- Borra lo que dependa de las canciones, solo en las tablas que existan en tu proyecto.
do $d$ declare t text; begin
  foreach t in array array['song_versions','song_votes','song_reports','user_favorites','user_song_notes'] loop
    if to_regclass('public.' || t) is not null then
      execute format('delete from public.%I where song_id::text in (select id::text from public.songs)', t);
    end if;
  end loop;
end $d$;
delete from public.songs;
-- 2) Inserta las 50 canciones. Los disparadores de comprobación de envíos (p. ej. check_song_submission) son para las canciones que suben los usuarios desde la app: se desactivan solo durante esta carga y se vuelven a activar al final.
alter table public.songs disable trigger user;
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional/la-cucaracha$t$, $t$Tradicional$t$, $t$La cucaracha$t$, $t$https://www.trasteo.com/tradicional/la-cucaracha$t$, '2026-12-24T12:00:00+00:00', $t$C
La cucaracha, la cucaracha,
              G7
ya no puede caminar,
porque no tiene, porque le falta
             C
una pata de atrás.
C
Una cosa me da risa:
                   G7
Pancho Villa sin camisa;
ya se van los carrancistas
                    C
porque vienen los villistas.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional/de-colores$t$, $t$Tradicional$t$, $t$De colores$t$, $t$https://www.trasteo.com/tradicional/de-colores$t$, '2026-12-24T12:00:00+00:00', $t$G                                                      D7
De colores, de colores se visten los campos en la primavera,
                                                        G
de colores, de colores son los pajaritos que vienen de afuera,
                                                   C
de colores, de colores es el arco iris que vemos lucir,
      G                                  D7                G
y por eso los grandes amores de muchos colores me gustan a mí.
G                                                                 D7
Canta el gallo, canta el gallo con el quiri, quiri, quiri, quiri, quiri,
                                                      G
la gallina, la gallina con el cara, cara, cara, cara, cara,
                                                        C
los polluelos, los polluelos con el pío, pío, pío, pío, pí,
      G                                  D7                G
y por eso los grandes amores de muchos colores me gustan a mí.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional/las-mananitas$t$, $t$Tradicional$t$, $t$Las mañanitas$t$, $t$https://www.trasteo.com/tradicional/las-mananitas$t$, '2026-12-24T12:00:00+00:00', $t$G                                            D7
Estas son las mañanitas que cantaba el rey David,
                                             G
hoy por ser día de tu santo te las cantamos aquí.
G                                             D7
Despierta, mi bien, despierta, mira que ya amaneció,
                                          G
ya los pajarillos cantan, la luna ya se metió.
G                                           D7
Qué linda está la mañana en que vengo a saludarte,
                                         G
venimos todos con gusto y placer a felicitarte.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional-son-jarocho/la-bamba$t$, $t$Tradicional (son jarocho)$t$, $t$La bamba$t$, $t$https://www.trasteo.com/tradicional-son-jarocho/la-bamba$t$, '2026-12-24T12:00:00+00:00', $t$C       F      G
Para bailar la bamba,
C       F      G
para bailar la bamba se necesita
C           F  G
una poca de gracia,
C           F                 G
una poca de gracia y otra cosita,
y arriba y arriba,
C                           F   G
y arriba y arriba, por ti seré,
C        F            G
por ti seré, por ti seré.
C           F G
Yo no soy marinero,
C           F               G
yo no soy marinero, soy capitán,
C       F            G
soy capitán, soy capitán.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional-mexico/la-llorona$t$, $t$Tradicional (México)$t$, $t$La llorona$t$, $t$https://www.trasteo.com/tradicional-mexico/la-llorona$t$, '2026-12-24T12:00:00+00:00', $t$Am                          E7
Todos me dicen el negro, llorona,
                Am
negro, pero cariñoso.
Am                             Dm
Yo soy como el chile verde, llorona,
                Am
picante, pero sabroso.
Dm                     Am
¡Ay de mí, llorona, llorona!
                    E7
Llorona, llévame al río,
                Am       Dm
tápame con tu rebozo, llorona,
                   Am
porque me muero de frío.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional/al-pasar-la-barca$t$, $t$Tradicional$t$, $t$Al pasar la barca$t$, $t$https://www.trasteo.com/tradicional/al-pasar-la-barca$t$, '2026-12-24T12:00:00+00:00', $t$C
Al pasar la barca me dijo el barquero:
                             G7
las niñas bonitas no pagan dinero.
Yo no soy bonita ni lo quiero ser,
                                C
las niñas bonitas se echan a perder.
C
Al volver la barca me volvió a decir:
                               G7
las niñas bonitas no pagan aquí.
Yo no soy bonita ni lo quiero ser,
                            C
arriba la barca, una, dos y tres.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$villancico-tradicional/los-peces-en-el-rio$t$, $t$Villancico tradicional$t$, $t$Los peces en el río$t$, $t$https://www.trasteo.com/villancico-tradicional/los-peces-en-el-rio$t$, '2026-12-24T12:00:00+00:00', $t$Am
La Virgen se está peinando
                   E7
entre cortina y cortina,
los cabellos son de oro
                    Am
y el peine de plata fina.
Dm                       Am
Pero mira cómo beben los peces en el río,
E7                                    Am
pero mira cómo beben por ver a Dios nacido.
Dm                          Am
Beben y beben y vuelven a beber,
    E7                               Am
los peces en el río por ver a Dios nacer.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$villancico-tradicional/campana-sobre-campana$t$, $t$Villancico tradicional$t$, $t$Campana sobre campana$t$, $t$https://www.trasteo.com/villancico-tradicional/campana-sobre-campana$t$, '2026-12-24T12:00:00+00:00', $t$C
Campana sobre campana,
                G7
y sobre campana una,
asómate a la ventana,
                    C
verás al Niño en la cuna.
F                    C
Belén, campanas de Belén,
                G7
que los ángeles tocan,
                  C
¿qué nuevas me traéis?$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$villancico-tradicional/la-marimorena$t$, $t$Villancico tradicional$t$, $t$La marimorena$t$, $t$https://www.trasteo.com/villancico-tradicional/la-marimorena$t$, '2026-12-24T12:00:00+00:00', $t$Am
En el portal de Belén
                     E7
hay estrellas, sol y luna,
la Virgen y San José
                         Am
y el Niño que está en la cuna.
G                        C
Ande, ande, ande, la marimorena,
G                                C
ande, ande, ande, que es la Nochebuena.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional-asturias/asturias-patria-querida$t$, $t$Tradicional (Asturias)$t$, $t$Asturias, patria querida$t$, $t$https://www.trasteo.com/tradicional-asturias/asturias-patria-querida$t$, '2026-12-24T12:00:00+00:00', $t$G
Asturias, patria querida,
                 D7
Asturias de mis amores,
¡quién estuviera en Asturias
              G
en algunas ocasiones!
G
Tengo de subir al árbol,
                  D7
tengo de coger la flor
y dásela a mi morena
                      G
que la ponga en el balcón.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional/don-gato$t$, $t$Tradicional$t$, $t$Don Gato$t$, $t$https://www.trasteo.com/tradicional/don-gato$t$, '2026-12-24T12:00:00+00:00', $t$C
Estaba el señor don Gato
                  G7
sentadito en su tejado,
marramiau, miau, miau,
                  C
sentadito en su tejado.
C
Ha recibido una carta
                    G7
por si quiere ser casado,
marramiau, miau, miau,
                    C
por si quiere ser casado.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional/arroz-con-leche$t$, $t$Tradicional$t$, $t$Arroz con leche$t$, $t$https://www.trasteo.com/tradicional/arroz-con-leche$t$, '2026-12-24T12:00:00+00:00', $t$C
Arroz con leche, me quiero casar
                               G7
con una señorita de San Nicolás,
que sepa coser, que sepa bordar,
                                     C
que sepa abrir la puerta para ir a jugar.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional/el-patio-de-mi-casa$t$, $t$Tradicional$t$, $t$El patio de mi casa$t$, $t$https://www.trasteo.com/tradicional/el-patio-de-mi-casa$t$, '2026-12-24T12:00:00+00:00', $t$C
El patio de mi casa es particular,
                                 G7
cuando llueve se moja como los demás.
Agáchate y vuélvete a agachar,
                                C
que los agachaditos no saben bailar.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional/los-pollitos-dicen$t$, $t$Tradicional$t$, $t$Los pollitos dicen$t$, $t$https://www.trasteo.com/tradicional/los-pollitos-dicen$t$, '2026-12-24T12:00:00+00:00', $t$D                            A7
Los pollitos dicen pío, pío, pío,
                                    D
cuando tienen hambre, cuando tienen frío.
                              A7
La gallina busca el maíz y el trigo,
                               D
les da la comida y les presta abrigo.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$villancico-gruber-1818-letra-esp-f-fliedner/noche-de-paz$t$, $t$Villancico (Gruber, 1818; letra esp. F. Fliedner)$t$, $t$Noche de paz$t$, $t$https://www.trasteo.com/villancico-gruber-1818-letra-esp-f-fliedner/noche-de-paz$t$, '2026-12-24T12:00:00+00:00', $t$C
Noche de paz, noche de amor,
G7               C
todo duerme en derredor.
F                                C
Entre los astros que esparcen su luz,
F                            C
bella anunciando al niñito Jesús,
G7                    C
brilla la estrella de paz,
G7                    C
brilla la estrella de paz.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional/tengo-una-muneca$t$, $t$Tradicional$t$, $t$Tengo una muñeca$t$, $t$https://www.trasteo.com/tradicional/tengo-una-muneca$t$, '2026-12-24T12:00:00+00:00', $t$C
Tengo una muñeca vestida de azul,
                           G7
con su camisita y su canesú.
La saqué a paseo, se me constipó,
                                C
la tengo en la cama con mucho dolor.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional/estaba-la-pajara-pinta$t$, $t$Tradicional$t$, $t$Estaba la pájara pinta$t$, $t$https://www.trasteo.com/tradicional/estaba-la-pajara-pinta$t$, '2026-12-24T12:00:00+00:00', $t$C
Estaba la pájara pinta
                        G7
sentadita en el verde limón,
con el pico recoge la rama,
                      C
con la rama recoge la flor.
F                              C
Ay, ay, ay, ¿cuándo veré a mi amor?$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional/mambru-se-fue-a-la-guerra$t$, $t$Tradicional$t$, $t$Mambrú se fue a la guerra$t$, $t$https://www.trasteo.com/tradicional/mambru-se-fue-a-la-guerra$t$, '2026-12-24T12:00:00+00:00', $t$C
Mambrú se fue a la guerra,
                           G7
¡qué dolor, qué dolor, qué pena!
Mambrú se fue a la guerra,
                C
no sé cuándo vendrá.
                    G7
Do, re, mi, do, re, fa,
                C
no sé cuándo vendrá.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional/el-cocherito-lere$t$, $t$Tradicional$t$, $t$El cocherito leré$t$, $t$https://www.trasteo.com/tradicional/el-cocherito-lere$t$, '2026-12-24T12:00:00+00:00', $t$C
El cocherito, leré,
                  G7
me dijo anoche, leré,
que si quería, leré,
                   C
montar en coche, leré.
C
Y yo le dije, leré,
                   G7
con gran salero, leré:
no quiero coche, leré,
           C
que me mareo.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$villancico-tradicional/arre-borriquito$t$, $t$Villancico tradicional$t$, $t$Arre, borriquito$t$, $t$https://www.trasteo.com/villancico-tradicional/arre-borriquito$t$, '2026-12-24T12:00:00+00:00', $t$C
En la puerta de mi casa
               G7
voy a poner un petardo
pa' que lo pise la vieja
                       C
que se lleve un buen regaño.
C
Arre, borriquito, arre, burro, arre,
                              G7
anda más deprisa que llegamos tarde.
Arre, borriquito, vamos a Belén,
                                  C
que mañana es fiesta y al otro también.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$villancico-tradicional/hacia-belen-va-una-burra$t$, $t$Villancico tradicional$t$, $t$Hacia Belén va una burra$t$, $t$https://www.trasteo.com/villancico-tradicional/hacia-belen-va-una-burra$t$, '2026-12-24T12:00:00+00:00', $t$Am
Hacia Belén va una burra, rin, rin,
yo me remendaba, yo me remendé,
                                    E7
yo me eché un remiendo, yo me lo quité,
cargada de chocolate.
Lleva su chocolatera, rin, rin,
yo me remendaba, yo me remendé,
                                    Am
yo me eché un remiendo, yo me lo quité,
su molinillo y su anafre.
G                       C
María, María, ven acá corriendo,
                                  E7
que el chocolatillo se lo están comiendo.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$villancico-tradicional/dime-nino-de-quien-eres$t$, $t$Villancico tradicional$t$, $t$Dime, niño, ¿de quién eres?$t$, $t$https://www.trasteo.com/villancico-tradicional/dime-nino-de-quien-eres$t$, '2026-12-24T12:00:00+00:00', $t$C
Dime, niño, ¿de quién eres,
                  G7
todo vestidito de blanco?
Soy de la Virgen María
               C
y del Espíritu Santo.
F
Resuenen con alegría
                   C
los cánticos de mi tierra
y viva el Niño de Dios
    G7               C
que nació en la Nochebuena.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$villancico-s-xvi-cancionero-de-upsala/riu-riu-chiu$t$, $t$Villancico (s. XVI, Cancionero de Upsala)$t$, $t$Riu, riu, chiu$t$, $t$https://www.trasteo.com/villancico-s-xvi-cancionero-de-upsala/riu-riu-chiu$t$, '2026-12-24T12:00:00+00:00', $t$Am                          G
Riu, riu, chiu, la guarda ribera,
Am                                E
Dios guardó el lobo de nuestra cordera,
Am                             E7   Am
Dios guardó el lobo de nuestra cordera.
Am                          G
El lobo rabioso la quiso morder,
Am                             E
mas Dios poderoso la supo defender;
Am                             G
quísole hacer que no pudiese pecar,
Am                             E7   Am
ni aun original esta Virgen no tuviera.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional/senora-santa-ana$t$, $t$Tradicional$t$, $t$Señora Santa Ana$t$, $t$https://www.trasteo.com/tradicional/senora-santa-ana$t$, '2026-12-24T12:00:00+00:00', $t$Am                                  E7
Señora Santa Ana, ¿por qué llora el niño?
                                Am
Por una manzana que se le ha perdido.
Am                         E7
Yo le daré una, yo le daré dos,
                             Am
una para el niño y otra para vos.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$villancico-tradicional/ya-vienen-los-reyes$t$, $t$Villancico tradicional$t$, $t$Ya vienen los Reyes$t$, $t$https://www.trasteo.com/villancico-tradicional/ya-vienen-los-reyes$t$, '2026-12-24T12:00:00+00:00', $t$C
Ya vienen los Reyes por el arenal,
                                  G7
ya le traen al Niño un muy rico pañal.
Oh, oh, oh, a Belén van los Reyes,
                           C
oh, oh, oh, que ya los veo yo.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$john-newton-1779/amazing-grace$t$, $t$John Newton (1779)$t$, $t$Amazing Grace$t$, $t$https://www.trasteo.com/john-newton-1779/amazing-grace$t$, '2026-12-24T12:00:00+00:00', $t$ G                 C         G
Amazing grace, how sweet the sound
                         D7
that saved a wretch like me.
  G                  C      G
I once was lost, but now am found,
    Em         D7    G
was blind, but now I see.
      G                    C        G
'Twas grace that taught my heart to fear,
                     D7
and grace my fears relieved;
    G                 C       G
how precious did that grace appear
    Em     D7      G
the hour I first believed.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional/house-of-the-rising-sun$t$, $t$Tradicional$t$, $t$House of the Rising Sun$t$, $t$https://www.trasteo.com/tradicional/house-of-the-rising-sun$t$, '2026-12-24T12:00:00+00:00', $t$      Am   C        D     F
There is a house in New Orleans
     Am       C      E
they call the Rising Sun,
         Am       C       D           F
and it's been the ruin of many a poor boy,
    Am     E        Am
and God, I know I'm one.
   Am     C     D       F
My mother was a tailor,
    Am       C        E
she sewed my new blue jeans;
   Am     C     D        F
my father was a gamblin' man
Am      E     Am
down in New Orleans.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional-inglaterra/scarborough-fair$t$, $t$Tradicional (Inglaterra)$t$, $t$Scarborough Fair$t$, $t$https://www.trasteo.com/tradicional-inglaterra/scarborough-fair$t$, '2026-12-24T12:00:00+00:00', $t$Am               G           Am
Are you going to Scarborough Fair?
C        Am        D        Am
Parsley, sage, rosemary and thyme.
  Am     C                   G
Remember me to one who lives there,
Am           G                  Am
for once she was a true love of mine.
Am                    G       Am
Tell her to make me a cambric shirt,
C        Am        D        Am
parsley, sage, rosemary and thyme,
    Am     C               G
without no seams nor needlework,
Am             G              Am
then she'll be a true love of mine.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional-s-xvi/greensleeves$t$, $t$Tradicional (s. XVI)$t$, $t$Greensleeves$t$, $t$https://www.trasteo.com/tradicional-s-xvi/greensleeves$t$, '2026-12-24T12:00:00+00:00', $t$ Am      C         G     Em
Alas, my love, you do me wrong
   Am      Dm     E        E7
to cast me off discourteously,
    Am     C         G        Em
for I have loved you well and long,
  Am       E       Am
delighting in your company.
C                G      Em
Greensleeves was all my joy,
Am               Dm   E
Greensleeves was my delight,
C                   G        Em
Greensleeves was my heart of gold,
    Am         E    Am
and who but my lady Greensleeves.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional-gospel/when-the-saints-go-marching-in$t$, $t$Tradicional (gospel)$t$, $t$When the Saints Go Marching In$t$, $t$https://www.trasteo.com/tradicional-gospel/when-the-saints-go-marching-in$t$, '2026-12-24T12:00:00+00:00', $t$             C
Oh, when the saints go marching in,
                                G7
oh, when the saints go marching in,
            C          C7      F
oh, Lord, I want to be in that number
         C         G7       C
when the saints go marching in.
             C
Oh, when the sun refuse to shine,
                           G7
oh, when the sun refuse to shine,
            C          C7      F
oh, Lord, I want to be in that number
         C     G7      C
when the sun refuse to shine.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$stephen-foster-1848/oh-susanna$t$, $t$Stephen Foster (1848)$t$, $t$Oh! Susanna$t$, $t$https://www.trasteo.com/stephen-foster-1848/oh-susanna$t$, '2026-12-24T12:00:00+00:00', $t$  C                         G7
I come from Alabama with my banjo on my knee,
    C                      G7               C
I'm goin' to Louisiana, my true love for to see.
   C                                    G7
It rained all night the day I left, the weather it was dry,
    C                              G7               C
the sun so hot I froze to death, Susanna, don't you cry.
F     C                            G7
Oh, Susanna, oh, don't you cry for me,
      C                         G7          C
for I come from Alabama with my banjo on my knee.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional-ee-uu/red-river-valley$t$, $t$Tradicional (EE. UU.)$t$, $t$Red River Valley$t$, $t$https://www.trasteo.com/tradicional-ee-uu/red-river-valley$t$, '2026-12-24T12:00:00+00:00', $t$          C                       G7
From this valley they say you are going,
                                        C
we will miss your bright eyes and sweet smile,
                                F
for they say you are taking the sunshine
         C              G7        C
that has brightened our pathway a while.
         C                     G7
Come and sit by my side if you love me,
                         C
do not hasten to bid me adieu,
                           F
but remember the Red River Valley
        C          G7           C
and the cowboy who loved you so true.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$brewster-higley-1872/home-on-the-range$t$, $t$Brewster Higley (1872)$t$, $t$Home on the Range$t$, $t$https://www.trasteo.com/brewster-higley-1872/home-on-the-range$t$, '2026-12-24T12:00:00+00:00', $t$         C    C7             F       Fm
Oh, give me a home where the buffalo roam,
          C            Dm       G7
where the deer and the antelope play,
      C         C7         F         Fm
where seldom is heard a discouraging word,
        C             G7         C
and the skies are not cloudy all day.
G7                C
Home, home on the range,
          Dm           G7       C
where the deer and the antelope play,
      C         C7         F         Fm
where seldom is heard a discouraging word,
        C             G7         C
and the skies are not cloudy all day.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$robert-burns-1788/auld-lang-syne$t$, $t$Robert Burns (1788)$t$, $t$Auld Lang Syne$t$, $t$https://www.trasteo.com/robert-burns-1788/auld-lang-syne$t$, '2026-12-24T12:00:00+00:00', $t$       G                       D7
Should auld acquaintance be forgot
    G                C
and never brought to mind?
       G                       D7
Should auld acquaintance be forgot,
    Em      C    D7   G
and days of auld lang syne?
    G
For auld lang syne, my dear,
    D7
for auld lang syne,
      G                      C
we'll take a cup o' kindness yet
    Em      C    D7   G
for days of auld lang syne.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional-irlanda/the-wild-rover$t$, $t$Tradicional (Irlanda)$t$, $t$The Wild Rover$t$, $t$https://www.trasteo.com/tradicional-irlanda/the-wild-rover$t$, '2026-12-24T12:00:00+00:00', $t$     G                            C
I've been a wild rover for many a year,
         G            D7                   G
and I've spent all my money on whiskey and beer,
                                         C
but now I'm returning with gold in great store,
      G          D7                     G
and I never will play the wild rover no more.
         D7              G                  C
And it's no, nay, never, no, nay, never, no more,
       G             C         D7        G
will I play the wild rover, no never, no more.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional-irlanda/whiskey-in-the-jar$t$, $t$Tradicional (Irlanda)$t$, $t$Whiskey in the Jar$t$, $t$https://www.trasteo.com/tradicional-irlanda/whiskey-in-the-jar$t$, '2026-12-24T12:00:00+00:00', $t$   G                      Em
As I was a-goin' over the far-famed Kerry Mountains,
  C                                G
I met with Captain Farrell and his money he was countin'.
  G                              Em
I first produced my pistol and I then produced my rapier,
      C                           G
said, "Stand and deliver, for you are a bold deceiver."
      D
Musha ring dumma do damma da,
G
whack for the daddy-o,
C
whack for the daddy-o,
        G       D      G
there's whiskey in the jar.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional-cancion-marinera/drunken-sailor$t$, $t$Tradicional (canción marinera)$t$, $t$Drunken Sailor$t$, $t$https://www.trasteo.com/tradicional-cancion-marinera/drunken-sailor$t$, '2026-12-24T12:00:00+00:00', $t$Dm
What shall we do with a drunken sailor,
C
what shall we do with a drunken sailor,
Dm
what shall we do with a drunken sailor
C            Dm
early in the morning?
Dm
Way, hey, and up she rises,
C
way, hey, and up she rises,
Dm
way, hey, and up she rises
C            Dm
early in the morning.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional-ee-uu/shenandoah$t$, $t$Tradicional (EE. UU.)$t$, $t$Shenandoah$t$, $t$https://www.trasteo.com/tradicional-ee-uu/shenandoah$t$, '2026-12-24T12:00:00+00:00', $t$    C             F       C
Oh, Shenandoah, I long to see you,
 F                C
away, you rolling river.
    Am            G       C
Oh, Shenandoah, I long to see you,
 Am       G      C
away, I'm bound away,
           F    G  C
'cross the wide Missouri.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional-espiritual/swing-low-sweet-chariot$t$, $t$Tradicional (espiritual)$t$, $t$Swing Low, Sweet Chariot$t$, $t$https://www.trasteo.com/tradicional-espiritual/swing-low-sweet-chariot$t$, '2026-12-24T12:00:00+00:00', $t$C                F    C
Swing low, sweet chariot,
                       G7
coming for to carry me home,
C                F    C
swing low, sweet chariot,
              G7       C
coming for to carry me home.
  C                      F          C
I looked over Jordan and what did I see,
                       G7
coming for to carry me home?
  C              F            C
A band of angels coming after me,
              G7       C
coming for to carry me home.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$frederic-weatherly-1913/danny-boy$t$, $t$Frederic Weatherly (1913)$t$, $t$Danny Boy$t$, $t$https://www.trasteo.com/frederic-weatherly-1913/danny-boy$t$, '2026-12-24T12:00:00+00:00', $t$    C              C7                   F
Oh, Danny boy, the pipes, the pipes are calling
             C        Am                G7
from glen to glen and down the mountain side.
    C                 C7            F
The summer's gone and all the roses falling,
               C        G7            C
it's you, it's you must go and I must bide.
            G7                        C
But come ye back when summer's in the meadow,
   C7                F                     C
or when the valley's hushed and white with snow,
             C       Am             F
'tis I'll be here in sunshine or in shadow,
    C              Am           G7       C
oh, Danny boy, oh, Danny boy, I love you so.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional-espiritual/down-by-the-riverside$t$, $t$Tradicional (espiritual)$t$, $t$Down by the Riverside$t$, $t$https://www.trasteo.com/tradicional-espiritual/down-by-the-riverside$t$, '2026-12-24T12:00:00+00:00', $t$          C
I'm gonna lay down my burden
down by the riverside, down by the riverside,
G7
down by the riverside,
          C
I'm gonna lay down my burden
down by the riverside,
    G7           C
and study war no more.
              F
I ain't gonna study war no more,
C
ain't gonna study war no more,
G7                       C
ain't gonna study war no more.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$james-pierpont-1857/jingle-bells$t$, $t$James Pierpont (1857)$t$, $t$Jingle Bells$t$, $t$https://www.trasteo.com/james-pierpont-1857/jingle-bells$t$, '2026-12-24T12:00:00+00:00', $t$C
Dashing through the snow
                    F
in a one-horse open sleigh,
         G7
o'er the fields we go,
                 C
laughing all the way.
Bells on bobtail ring,
               F
making spirits bright,
            C
what fun it is to ride and sing
  G7               C
a sleighing song tonight!
Jingle bells, jingle bells,
jingle all the way!
F               C
Oh, what fun it is to ride
     D7             G7
in a one-horse open sleigh, hey!$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$villancico-gruber-1818-letra-ingl-j-f-young/silent-night$t$, $t$Villancico (Gruber, 1818; letra ingl. J. F. Young)$t$, $t$Silent Night$t$, $t$https://www.trasteo.com/villancico-gruber-1818-letra-ingl-j-f-young/silent-night$t$, '2026-12-24T12:00:00+00:00', $t$C
Silent night, holy night,
G7           C
all is calm, all is bright
F                C
round yon virgin mother and child.
F              C
Holy infant so tender and mild,
G7                C
sleep in heavenly peace,
C        G7       C
sleep in heavenly peace.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$stephen-foster-1850/camptown-races$t$, $t$Stephen Foster (1850)$t$, $t$Camptown Races$t$, $t$https://www.trasteo.com/stephen-foster-1850/camptown-races$t$, '2026-12-24T12:00:00+00:00', $t$    C
The Camptown ladies sing this song,
             G7
doo-dah, doo-dah,
    C
the Camptown racetrack's five miles long,
    G7      C
oh, doo-dah day.
C
Goin' to run all night,
F                C
goin' to run all day,
I'll bet my money on the bobtail nag,
    G7              C
somebody bet on the bay.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional-escocia/my-bonnie-lies-over-the-ocean$t$, $t$Tradicional (Escocia)$t$, $t$My Bonnie Lies Over the Ocean$t$, $t$https://www.trasteo.com/tradicional-escocia/my-bonnie-lies-over-the-ocean$t$, '2026-12-24T12:00:00+00:00', $t$   G           C        G
My Bonnie lies over the ocean,
               A7       D7
my Bonnie lies over the sea,
   G           C        G
my Bonnie lies over the ocean,
    C             D7        G
oh, bring back my Bonnie to me.
G           C
Bring back, bring back,
    D7                      G
oh, bring back my Bonnie to me, to me.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional-ee-uu/oh-my-darling-clementine$t$, $t$Tradicional (EE. UU.)$t$, $t$Oh My Darling, Clementine$t$, $t$https://www.trasteo.com/tradicional-ee-uu/oh-my-darling-clementine$t$, '2026-12-24T12:00:00+00:00', $t$     C
In a cavern, in a canyon,
                 G7
excavating for a mine,
        C
dwelt a miner, forty-niner,
        G7             C
and his daughter Clementine.
       C
Oh, my darling, oh, my darling,
                     G7
oh, my darling Clementine,
        C
you are lost and gone forever,
         G7           C
dreadful sorry, Clementine.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional-ee-uu/she-ll-be-coming-round-the-mountain$t$, $t$Tradicional (EE. UU.)$t$, $t$She'll Be Coming 'Round the Mountain$t$, $t$https://www.trasteo.com/tradicional-ee-uu/she-ll-be-coming-round-the-mountain$t$, '2026-12-24T12:00:00+00:00', $t$          C
She'll be coming 'round the mountain when she comes,
                                              G7
she'll be coming 'round the mountain when she comes,
          C
she'll be coming 'round the mountain,
F
she'll be coming 'round the mountain,
          G7                                  C
she'll be coming 'round the mountain when she comes.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional-espiritual/michael-row-the-boat-ashore$t$, $t$Tradicional (espiritual)$t$, $t$Michael, Row the Boat Ashore$t$, $t$https://www.trasteo.com/tradicional-espiritual/michael-row-the-boat-ashore$t$, '2026-12-24T12:00:00+00:00', $t$C                                F   C
Michael, row the boat ashore, hallelujah,
                 Em    Dm     C      G7 C
Michael, row the boat ashore, hallelujah.
C                                 F   C
Sister, help to trim the sail, hallelujah,
                Em       Dm    C      G7 C
sister, help to trim the sail, hallelujah.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional-escocia/the-water-is-wide$t$, $t$Tradicional (Escocia)$t$, $t$The Water Is Wide$t$, $t$https://www.trasteo.com/tradicional-escocia/the-water-is-wide$t$, '2026-12-24T12:00:00+00:00', $t$    G        C       G
The water is wide, I can't cross o'er,
    Em      Am     D
and neither have I wings to fly.
     G    C         G
Give me a boat that can carry two,
    Em         C       D7       G
and both shall row, my love and I.$t$, 'Trasteo', false);
insert into public.songs (slug, artist, title, url, fetched_at, raw_content, submitted_by, hidden) values ($t$tradicional-cancion-marinera/the-leaving-of-liverpool$t$, $t$Tradicional (canción marinera)$t$, $t$The Leaving of Liverpool$t$, $t$https://www.trasteo.com/tradicional-cancion-marinera/the-leaving-of-liverpool$t$, '2026-12-24T12:00:00+00:00', $t$G                            C
Farewell to you, my own true love,
                     G
I am going far, far away;
                      Em D
I am bound for Californi-a,
                                G
and I know that I'll return someday.
   D                           G
So fare thee well, my own true love,
                                  D
for when I return, united we will be;
                                       G
it's not the leaving of Liverpool that grieves me,
       C               D        G
but my darling, when I think of thee.$t$, 'Trasteo', false);
alter table public.songs enable trigger user;
commit;
