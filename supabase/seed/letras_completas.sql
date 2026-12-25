-- Trasteo: pone la letra completa (con acordes) a las canciones libres ya cargadas.
-- Solo actualiza la letra de esas canciones (por su dirección); no borra nada ni toca favoritos o notas.
-- Ejecutar en Supabase › SQL Editor. Todo va en una transacción: si algo falla, no cambia nada.
begin;
-- El disparador de comprobación de envíos de usuarios se desactiva solo durante esta actualización.
alter table public.songs disable trigger user;
update public.songs set raw_content = $t$C
La cucaracha, la cucaracha,
              G7
ya no puede caminar,
porque no tiene, porque le falta
             C
una pata de atrás.
C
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
porque vienen los villistas.

C
La cucaracha, la cucaracha,
              G7
ya no puede caminar,
porque no tiene, porque le falta
             C
una pata de atrás.

C
Para sarapes, Saltillo;
                 G7
Chihuahua para soldados;
para mujeres, Jalisco;
                   C
para amar, toditos lados.

C
La cucaracha, la cucaracha,
              G7
ya no puede caminar,
porque no tiene, porque le falta
             C
una pata de atrás.

C
Todas las muchachas tienen
                  G7
en los ojos dos estrellas,
pero las mexicanitas
                  C
de seguro son más bellas.

C
La cucaracha, la cucaracha,
              G7
ya no puede caminar,
porque no tiene, porque le falta
             C
una pata de atrás.$t$, updated_at = now() where url = $t$https://www.trasteo.com/tradicional/la-cucaracha$t$;
update public.songs set raw_content = $t$G                                                      D7
De colores, de colores se visten los campos en la primavera,
                                                        G
de colores, de colores son los pajaritos que vienen de afuera,
                                                   C
de colores, de colores es el arco iris que vemos lucir,
      G                                  D7                G
y por eso los grandes amores de muchos colores me gustan a mí,
      G                                  D7                G
y por eso los grandes amores de muchos colores me gustan a mí.

G                                                                 D7
Canta el gallo, canta el gallo con el quiri, quiri, quiri, quiri, quiri,
                                                      G
la gallina, la gallina con el cara, cara, cara, cara, cara,
                                                        C
los polluelos, los polluelos con el pío, pío, pío, pío, pí,
      G                                  D7                G
y por eso los grandes amores de muchos colores me gustan a mí,
      G                                  D7                G
y por eso los grandes amores de muchos colores me gustan a mí.

G                                                       D7
De colores, de colores brillantes y finos se viste la aurora,
                                                          G
de colores, de colores son los mil reflejos que el sol atesora,
                                                        C
de colores, de colores se viste el diamante que vemos lucir,
      G                                  D7                G
y por eso los grandes amores de muchos colores me gustan a mí,
      G                                  D7                G
y por eso los grandes amores de muchos colores me gustan a mí.$t$, updated_at = now() where url = $t$https://www.trasteo.com/tradicional/de-colores$t$;
update public.songs set raw_content = $t$G                                            D7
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
venimos todos con gusto y placer a felicitarte.
G                                           D7
Ya viene amaneciendo, ya la luz del día nos dio,
                                    G
levántate de mañana, mira que ya amaneció.

G                                           D7
El día en que tú naciste nacieron todas las flores,
                                            G
y en la pila del bautismo cantaron los ruiseñores.
G                                           D7
Quisiera ser solecito para entrar por tu ventana
                                         G
y darte los buenos días acostadita en tu cama.

G                                      D7
Volaron cuatro palomas por todita la vereda,
                                               G
hoy por ser día de tu santo te deseamos que te quieran.
G                                            D7
Estas son las mañanitas que cantaba el rey David,
                                             G
hoy por ser día de tu santo te las cantamos aquí.$t$, updated_at = now() where url = $t$https://www.trasteo.com/tradicional/las-mananitas$t$;
update public.songs set raw_content = $t$C       F      G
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
soy capitán, soy capitán.

C      F      G
Bamba, bamba,
C      F      G
bamba, bamba,
C      F      G
bamba, bamba,
C      F      G
bamba, bamba, bam.

C      F      G
Para subir al cielo,
C      F      G
para subir al cielo se necesita
C            F   G
una escalera grande,
C            F                   G
una escalera grande y otra chiquita,
y arriba y arriba,
C                           F   G
y arriba y arriba, por ti seré,
C        F            G
por ti seré, por ti seré.

C             F     G
En mi casa me dicen
C            F            G
el inocente, porque tengo chamaquitas
C                   F           G
de quince a veinte, de quince a veinte.

C      F      G
Bamba, bamba,
C      F      G
bamba, bamba,
C      F      G
bamba, bamba,
C      F      G
bamba, bamba, bam.$t$, updated_at = now() where url = $t$https://www.trasteo.com/tradicional-son-jarocho/la-bamba$t$;
update public.songs set raw_content = $t$Am                          E7
Todos me dicen el negro, Llorona,
               Am
negro pero cariñoso;
Am                          E7
todos me dicen el negro, Llorona,
               Am
negro pero cariñoso.
Dm                   Am
Yo soy como el chile verde, Llorona,
  E7           Am
picante pero sabroso;
Dm                   Am
yo soy como el chile verde, Llorona,
  E7           Am
picante pero sabroso.

Am                    E7
Ay de mí, Llorona, Llorona,
                    Am
Llorona, llévame al río;
Am                       E7
tápame con tu rebozo, Llorona,
                   Am
porque me muero de frío.
Dm                    Am
Ay de mí, Llorona, Llorona,
   E7               Am
Llorona, llévame al río;
Dm                       Am
tápame con tu rebozo, Llorona,
   E7              Am
porque me muero de frío.

Am                           E7
Salías del templo un día, Llorona,
                      Am
cuando al pasar yo te vi;
Am                          E7
hermoso huipil llevabas, Llorona,
                 Am
que la Virgen te creí.
Dm                Am
Hermoso huipil llevabas, Llorona,
       E7           Am
que la Virgen te creí.

Am                              E7
No sé qué tienen las flores, Llorona,
                    Am
las flores del camposanto,
Am                                 E7
que cuando las mueve el viento, Llorona,
                    Am
parece que están llorando.
Dm                      Am
Que cuando las mueve el viento, Llorona,
  E7                Am
parece que están llorando.

Am                    E7
Ay de mí, Llorona, Llorona,
                  Am
Llorona de azul celeste;
Am                             E7
y aunque la vida me cueste, Llorona,
                Am
no dejaré de quererte.
Dm                  Am
Y aunque la vida me cueste, Llorona,
     E7         Am
no dejaré de quererte.$t$, updated_at = now() where url = $t$https://www.trasteo.com/tradicional-mexico/la-llorona$t$;
update public.songs set raw_content = $t$C
Al pasar la barca
              G7
me dijo el barquero:
las niñas bonitas
           C
no pagan dinero.

C
Yo no soy bonita
             G7
ni lo quiero ser,
yo pago dinero
            C
como otra mujer.

C
Al pasar la barca
              G7
me dijo el barquero:
las niñas bonitas
           C
no pagan dinero.

C
Yo no soy bonita
             G7
ni lo quiero ser,
yo pago dinero
            C
como otra mujer.$t$, updated_at = now() where url = $t$https://www.trasteo.com/tradicional/al-pasar-la-barca$t$;
update public.songs set raw_content = $t$Am
La Virgen se está peinando
                   E7
entre cortina y cortina;
los cabellos son de oro
                    Am
y el peine de plata fina.

Am
Pero mira cómo beben
                E7
los peces en el río,
pero mira cómo beben
                 Am
por ver a Dios nacido.
Dm                          Am
Beben y beben y vuelven a beber,
    E7                               Am
los peces en el río por ver a Dios nacer.

Am
La Virgen lava pañales
                     E7
y los tiende en el romero;
los pajarillos cantando
                 Am
y el romero floreciendo.

Am
Pero mira cómo beben
                E7
los peces en el río,
pero mira cómo beben
                 Am
por ver a Dios nacido.
Dm                          Am
Beben y beben y vuelven a beber,
    E7                               Am
los peces en el río por ver a Dios nacer.

Am
La Virgen se está lavando
                    E7
con un poquito de jabón;
se le picaron las manos,
                Am
manos de mi corazón.

Am
Pero mira cómo beben
                E7
los peces en el río,
pero mira cómo beben
                 Am
por ver a Dios nacido.
Dm                          Am
Beben y beben y vuelven a beber,
    E7                               Am
los peces en el río por ver a Dios nacer.$t$, updated_at = now() where url = $t$https://www.trasteo.com/villancico-tradicional/los-peces-en-el-rio$t$;
update public.songs set raw_content = $t$C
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
¿qué nuevas me traéis?

C
Recogido tu rebaño,
                    G7
¿a dónde vas, pastorcito?
Voy a llevar al portal
                    C
requesón, manteca y vino.

F                    C
Belén, campanas de Belén,
        G7
que los ángeles tocan,
               C
¿qué nuevas me traéis?

C
Campana sobre campana,
                G7
y sobre campana dos,
asómate a esa ventana,
                     C
porque está naciendo Dios.

F                    C
Belén, campanas de Belén,
        G7
que los ángeles tocan,
               C
¿qué nuevas me traéis?

C
Campana sobre campana,
                G7
y sobre campana tres,
en una cruz a esta hora
                 C
el Niño va a padecer.

F                    C
Belén, campanas de Belén,
        G7
que los ángeles tocan,
               C
¿qué nuevas me traéis?$t$, updated_at = now() where url = $t$https://www.trasteo.com/villancico-tradicional/campana-sobre-campana$t$;
update public.songs set raw_content = $t$Am
En el portal de Belén
                     E7
hay estrellas, sol y luna,
la Virgen y San José
                         Am
y el Niño que está en la cuna.

Am                       E7
Ande, ande, ande, la marimorena,
                                 Am
ande, ande, ande, que es la Nochebuena.
Am                       E7
Ande, ande, ande, la marimorena,
                                 Am
ande, ande, ande, que es la Nochebuena.

Am
En el portal de Belén
                 E7
gitanillos han entrado,
y al Niño que está en la cuna
                     Am
los pañales le han robado.

Am                       E7
Ande, ande, ande, la marimorena,
                                 Am
ande, ande, ande, que es la Nochebuena.

Am
Los pastores que supieron
                   E7
que el Niño quería fiesta,
hubo pastor que rompió
                   Am
tres pares de castañuelas.

Am                       E7
Ande, ande, ande, la marimorena,
                                 Am
ande, ande, ande, que es la Nochebuena.

Am
Esta noche es Nochebuena
             E7
y mañana Navidad;
saca la bota, María,
                 Am
que me voy a emborrachar.

Am                       E7
Ande, ande, ande, la marimorena,
                                 Am
ande, ande, ande, que es la Nochebuena.
Am                       E7
Ande, ande, ande, la marimorena,
                                 Am
ande, ande, ande, que es la Nochebuena.$t$, updated_at = now() where url = $t$https://www.trasteo.com/villancico-tradicional/la-marimorena$t$;
update public.songs set raw_content = $t$G
Asturias, patria querida,
                 D7
Asturias de mis amores,
¡ay, quién estuviera en Asturias
                G
en algunas ocasiones!

C                 G
Tengo de subir al árbol,
                  D7
tengo de coger la flor,
                 G
y dársela a mi morena,
                   D7 G
que la ponga en el balcón.

C                     G
Que la ponga en el balcón,
                 D7
que la deje de poner,
                  G
tengo de subir al árbol
                  D7   G
y la flor he de coger.

G
Asturias, patria querida,
                 D7
Asturias de mis amores,
¡ay, quién estuviera en Asturias
                G
en algunas ocasiones!$t$, updated_at = now() where url = $t$https://www.trasteo.com/tradicional-asturias/asturias-patria-querida$t$;
update public.songs set raw_content = $t$C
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
por si quiere ser casado.

F
Con una gatita blanca,
                   C
sobrina de un gato pardo,
                 G7
marramiau, miau, miau,
                   C
sobrina de un gato pardo.

C
El gato, por ir a verla,
                  G7
se ha caído del tejado,
marramiau, miau, miau,
                  C
se ha caído del tejado.

C
Se ha roto siete costillas,
                 G7
el espinazo y el rabo,
marramiau, miau, miau,
                 C
el espinazo y el rabo.

F
Ya lo llevan a enterrar
                    C
por la calle del pescado,
                 G7
marramiau, miau, miau,
                    C
por la calle del pescado.

C
Al olor de las sardinas
                 G7
el gato ha resucitado,
marramiau, miau, miau,
                 C
el gato ha resucitado.

F
Por eso dice la gente:
                      C
«siete vidas tiene un gato»,
                 G7
marramiau, miau, miau,
                     C
siete vidas tiene un gato.$t$, updated_at = now() where url = $t$https://www.trasteo.com/tradicional/don-gato$t$;
update public.songs set raw_content = $t$C
Arroz con leche,
            G7
me quiero casar
con una señorita
           C
de San Nicolás.

C
Que sepa coser,
            G7
que sepa bordar,
que sepa abrir la puerta
            C
para ir a jugar.

C
Con esta sí,
         G7
con esta no,
con esta señorita
        C
me caso yo.

C
Yo soy la viudita
            G7
del conde Larel,
me quiero casar
                   C
y no encuentro con quién.

C
Contigo sí,
        G7
contigo no,
contigo, mi vida,
          C
me casaré yo.$t$, updated_at = now() where url = $t$https://www.trasteo.com/tradicional/arroz-con-leche$t$;
update public.songs set raw_content = $t$C
El patio de mi casa
          G7
es particular,
cuando llueve se moja
           C
como los demás.

C
Agáchate
                G7
y vuélvete a agachar,
que las agachaditas
            C
no saben bailar.

C
H, I, J, K,
          G7
L, LL, M, A,
que si tú no me quieres
                 C
otro amigo me querrá.

C
Chocolate, molinillo,
                     G7
corre, corre, que te pillo;
a estirar, a estirar,
                    C
que la reina va a pasar.$t$, updated_at = now() where url = $t$https://www.trasteo.com/tradicional/el-patio-de-mi-casa$t$;
update public.songs set raw_content = $t$D
Los pollitos dicen
          A7
pío, pío, pío,
cuando tienen hambre,
              D
cuando tienen frío.

D
La gallina busca
             A7
el maíz y el trigo,
les da la comida
              D
y les presta abrigo.

G
Bajo sus dos alas,
D
acurrucaditos,
A7
duermen los pollitos
              D
hasta el otro día.

D
Los pollitos dicen
          A7
pío, pío, pío,
cuando tienen hambre,
              D
cuando tienen frío.$t$, updated_at = now() where url = $t$https://www.trasteo.com/tradicional/los-pollitos-dicen$t$;
update public.songs set raw_content = $t$C
Noche de paz, noche de amor,
G7               C
todo duerme en derredor;
F                      C
entre los astros que esparcen su luz,
F                     C
bella anunciando al niñito Jesús,
G7                    C
brilla la estrella de paz,
C         G7          C
brilla la estrella de paz.

C
Noche de paz, noche de amor,
G7                     C
oye humilde el fiel pastor
F                   C
coros celestes que anuncian salud,
F                    C
gracias y glorias en gran plenitud:
G7                     C
¡por nuestro buen Redentor,
C           G7        C
por nuestro buen Redentor!

C
Noche de paz, noche de amor,
G7                   C
ved qué bello resplandor
F                     C
luce en el rostro del niño Jesús,
F                  C
en el pesebre, del mundo la luz,
G7                 C
astro de eterno fulgor,
C         G7       C
astro de eterno fulgor.$t$, updated_at = now() where url = $t$https://www.trasteo.com/villancico-gruber-1818-letra-esp-f-fliedner/noche-de-paz$t$;
update public.songs set raw_content = $t$C
Tengo una muñeca
            G7
vestida de azul,
con su camisita
y su canesú.

C
La saqué a paseo,
            G7
se me constipó,
la tengo en la cama
            C
con mucho dolor.

C
Esta mañanita
              G7
me dijo el doctor
que le dé jarabe
con un tenedor.

C
Dos y dos son cuatro,
                 G7
cuatro y dos son seis,
seis y dos son ocho,
             C
y ocho, dieciséis.

C
Y ocho, veinticuatro,
             G7
y ocho, treinta y dos,
ánimas benditas,
             C
me arrodillo yo.$t$, updated_at = now() where url = $t$https://www.trasteo.com/tradicional/tengo-una-muneca$t$;
update public.songs set raw_content = $t$G
Estaba la pájara pinta
                        D7
sentadita en el verde limón;
con el pico recoge la rama,
                      G
con la rama recoge la flor.

G
Ay, ay, ay,
                  D7
¿dónde estará mi amor?
Ay, ay, ay,
                  G
¿dónde estará mi amor?

G
Me arrodillo a los pies de mi amante,
                          D7
me levanto constante, constante;
dame una mano, dame la otra,
                        G
dame un besito sobre la boca.

G
Daré la media vuelta,
                 D7
daré la vuelta entera,
daré un pasito atrás,
                G
haciendo la reverencia.

G
Pero no, pero no, pero no,
                D7
porque me da vergüenza,
pero sí, pero sí, pero sí,
                   G
porque te quiero a ti.$t$, updated_at = now() where url = $t$https://www.trasteo.com/tradicional/estaba-la-pajara-pinta$t$;
update public.songs set raw_content = $t$C
Mambrú se fue a la guerra,
                          G7
qué dolor, qué dolor, qué pena,
Mambrú se fue a la guerra,
                C
no sé cuándo vendrá.
Do, re, mi, do, re, fa,
                C
no sé cuándo vendrá.

C
Si vendrá por la Pascua,
                          G7
qué dolor, qué dolor, qué gracia,
si vendrá por la Pascua
              C
o por la Trinidad.
Do, re, mi, do, re, fa,
              C
o por la Trinidad.

C
La Trinidad se pasa,
                          G7
qué dolor, qué dolor, qué guasa,
la Trinidad se pasa,
                C
Mambrú no viene ya.
Do, re, mi, do, re, fa,
                C
Mambrú no viene ya.

C
Por allí viene un paje,
                          G7
qué dolor, qué dolor, qué traje,
por allí viene un paje,
                  C
¿qué noticias traerá?
Do, re, mi, do, re, fa,
                  C
¿qué noticias traerá?

C
Las noticias que trae,
                         G7
qué dolor, qué dolor, me caigo,
las noticias que trae:
                C
Mambrú muerto está.
Do, re, mi, do, re, fa,
                C
Mambrú muerto está.

C
Que lo llevan a enterrar,
                          G7
qué dolor, qué dolor, qué pesar,
que lo llevan a enterrar
                C
entre cuatro oficiales.
Do, re, mi, do, re, fa,
                C
entre cuatro oficiales.$t$, updated_at = now() where url = $t$https://www.trasteo.com/tradicional/mambru-se-fue-a-la-guerra$t$;
update public.songs set raw_content = $t$C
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
que me mareo, leré.

C
El nombre de María,
                 G7
que cinco letras tiene:
la M, la A, la R,
         C
la I, la A: María.$t$, updated_at = now() where url = $t$https://www.trasteo.com/tradicional/el-cocherito-lere$t$;
update public.songs set raw_content = $t$C
En el cielo hay una estrella
                G7
que a los Reyes guía;
va derecha hacia el portal
               C
de la Virgen María.

C
Arre, borriquito,
              G7
arre, burro, arre,
anda más deprisa,
             C
que llegamos tarde.
C
Arre, borriquito,
          G7
vamos a Belén,
que mañana es fiesta
             C
y al otro también.

C
En el cielo hay una estrella
                G7
que a los Reyes guía;
va derecha hacia el portal
               C
de la Virgen María.

C
Arre, borriquito,
              G7
arre, burro, arre,
anda más deprisa,
             C
que llegamos tarde.
C
Arre, borriquito,
          G7
vamos a Belén,
que mañana es fiesta
             C
y al otro también.$t$, updated_at = now() where url = $t$https://www.trasteo.com/villancico-tradicional/arre-borriquito$t$;
update public.songs set raw_content = $t$Am
Hacia Belén va una burra, rin, rin,
yo me remendaba, yo me remendé,
yo me eché un remiendo, yo me lo quité,
                E7
cargada de chocolate.
Lleva su chocolatera, rin, rin,
yo me remendaba, yo me remendé,
yo me eché un remiendo, yo me lo quité,
                    Am
su molinillo y su anafre.

Am                       E7
María, María, ven acá corriendo,
                                  Am
que el chocolatillo se lo están comiendo.
Am                      E7
María, María, ven acá volando,
                                   Am
que el chocolatillo se lo están llevando.

Am
En el portal de Belén, rin, rin,
yo me remendaba, yo me remendé,
yo me eché un remiendo, yo me lo quité,
                  E7
han entrado los ratones,
y al bueno de San José, rin, rin,
yo me remendaba, yo me remendé,
yo me eché un remiendo, yo me lo quité,
                    Am
le han roído los calzones.

Am                       E7
María, María, ven acá corriendo,
                                 Am
que los calzoncillos los están royendo.
Am                      E7
María, María, ven acá volando,
                                  Am
que los calzoncillos los están llevando.$t$, updated_at = now() where url = $t$https://www.trasteo.com/villancico-tradicional/hacia-belen-va-una-burra$t$;
update public.songs set raw_content = $t$C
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
                  G7
y viva el Niño de Dios,
                     C
que nació en la Nochebuena.

C
Dime, niño, ¿de quién eres,
                 G7
y si te llamas Jesús?
Soy amor en el pesebre
                    C
y sufrimiento en la cruz.

F
Resuenen con alegría
                   C
los cánticos de mi tierra
                  G7
y viva el Niño de Dios,
                     C
que nació en la Nochebuena.

C
La Nochebuena se viene,
                 G7
la Nochebuena se va,
y nosotros nos iremos
                C
y no volveremos más.

F
Resuenen con alegría
                   C
los cánticos de mi tierra
                  G7
y viva el Niño de Dios,
                     C
que nació en la Nochebuena.$t$, updated_at = now() where url = $t$https://www.trasteo.com/villancico-tradicional/dime-nino-de-quien-eres$t$;
update public.songs set raw_content = $t$Am                          E7
Riu, riu, chiu, la guarda ribera,
                                  Am
Dios guardó el lobo de nuestra cordera,
                                  Am
Dios guardó el lobo de nuestra cordera.

Am                          E7
El lobo rabioso la quiso morder,
                               Am
mas Dios poderoso la supo defender;
                               E7
quísole hacer que no pudiese pecar,
                                 Am
ni aun original esta Virgen no tuviera.

Am                          E7
Riu, riu, chiu, la guarda ribera,
                                  Am
Dios guardó el lobo de nuestra cordera.

Am                              E7
Este que es nacido es el gran Monarca,
                             Am
Cristo patriarca de carne vestido;
                               E7
hanos redimido con se hacer chiquito,
                                 Am
aunque era infinito, finito se hiciera.

Am                          E7
Riu, riu, chiu, la guarda ribera,
                                  Am
Dios guardó el lobo de nuestra cordera.

Am                                E7
Yo vi mil garzones que andaban cantando,
                              Am
por aquí volando haciendo mil sones,
                                       E7
diciendo a gascones: «Gloria sea en el cielo,
                                Am
y paz en el suelo, pues Jesús naciera».

Am                          E7
Riu, riu, chiu, la guarda ribera,
                                  Am
Dios guardó el lobo de nuestra cordera,
                                  Am
Dios guardó el lobo de nuestra cordera.$t$, updated_at = now() where url = $t$https://www.trasteo.com/villancico-s-xvi-cancionero-de-upsala/riu-riu-chiu$t$;
update public.songs set raw_content = $t$Am
Señora Santa Ana,
                  E7
¿por qué llora el niño?
Por una manzana
                Am
que se le ha perdido.

Am
Yo le daré una,
           E7
yo le daré dos:
una para el niño
            Am
y otra para vos.

Am
Manzanita de oro,
           E7
si yo te hallara,
se la diera al niño
           Am
para que callara.

Am
Duérmete, niño,
             E7
duérmete ya,
que viene el coco
         Am
y te comerá.$t$, updated_at = now() where url = $t$https://www.trasteo.com/tradicional/senora-santa-ana$t$;
update public.songs set raw_content = $t$C
Ya vienen los Reyes
             G7
por los arenales,
ya le traen al Niño
            C
muy ricos pañales.

F           C
Oro trae Melchor,
            G7
incienso Gaspar,
y olorosa mirra
            C
el rey Baltasar.

C
Ya vienen los Reyes
              G7
por aquel camino,
ya le traen al Niño
           C
pañales de lino.

F           C
Oro trae Melchor,
            G7
incienso Gaspar,
y olorosa mirra
            C
el rey Baltasar.$t$, updated_at = now() where url = $t$https://www.trasteo.com/villancico-tradicional/ya-vienen-los-reyes$t$;
update public.songs set raw_content = $t$ G                 C         G
Amazing grace, how sweet the sound
                         D7
that saved a wretch like me;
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
the hour I first believed.

        G             C         G
Through many dangers, toils and snares
               D7
I have already come;
     G                     C         G
'tis grace hath brought me safe thus far,
    Em         D7      G
and grace will lead me home.

    G                 C       G
The Lord has promised good to me,
                   D7
his word my hope secures;
   G                  C       G
he will my shield and portion be
   Em      D7     G
as long as life endures.

     G                    C        G
When we've been there ten thousand years,
                      D7
bright shining as the sun,
      G               C          G
we've no less days to sing God's praise
     Em        D7      G
than when we'd first begun.$t$, updated_at = now() where url = $t$https://www.trasteo.com/john-newton-1779/amazing-grace$t$;
update public.songs set raw_content = $t$Am               G           Am
Are you going to Scarborough Fair?
C        Am        C        D
Parsley, sage, rosemary and thyme;
  Am           C             G
remember me to one who lives there,
Am           G                  Am
for once she was a true love of mine.

Am                    G       Am
Tell her to make me a cambric shirt,
C        Am        C        D
parsley, sage, rosemary and thyme,
    Am              C          G
without any seam or fine needlework,
Am              G                 Am
and then she'll be a true love of mine.

Am                     G          Am
Tell her to wash it in yonder dry well,
C        Am        C        D
parsley, sage, rosemary and thyme,
      Am                 C             G
where never sprung water nor rain ever fell,
Am              G                 Am
and then she'll be a true love of mine.

Am                    G      Am
Tell her to dry it on yonder thorn,
C        Am        C        D
parsley, sage, rosemary and thyme,
      Am                 C              G
which never bore blossom since Adam was born,
Am              G                 Am
and then she'll be a true love of mine.

Am               G           Am
Are you going to Scarborough Fair?
C        Am        C        D
Parsley, sage, rosemary and thyme;
  Am           C             G
remember me to one who lives there,
Am           G                  Am
for once she was a true love of mine.$t$, updated_at = now() where url = $t$https://www.trasteo.com/tradicional-inglaterra/scarborough-fair$t$;
update public.songs set raw_content = $t$ Am      C         G     Em
Alas, my love, you do me wrong
   Am             E        E7
to cast me off discourteously,
    Am     C         G        Em
for I have loved you well and long,
  Am       E7      Am
delighting in your company.

C                G      Em
Greensleeves was all my joy,
Am                    E
Greensleeves was my delight;
C                   G        Em
Greensleeves was my heart of gold,
    Am         E7        Am
and who but my lady Greensleeves?

     Am          C       G       Em
Your vows you've broken, like my heart,
    Am               E       E7
oh, why did you so enrapture me?
    Am  C         G      Em
Now I remain in a world apart,
       Am      E7          Am
but my heart remains in captivity.

C                G      Em
Greensleeves was all my joy,
Am                    E
Greensleeves was my delight;
C                   G        Em
Greensleeves was my heart of gold,
    Am         E7        Am
and who but my lady Greensleeves?

  Am        C     G       Em
I have been ready at your hand
   Am                 E     E7
to grant whatever you would crave;
  Am        C       G        Em
I have both wagered life and land,
     Am       E7              Am
your love and goodwill for to have.

C                G      Em
Greensleeves was all my joy,
Am                    E
Greensleeves was my delight;
C                   G        Em
Greensleeves was my heart of gold,
    Am         E7        Am
and who but my lady Greensleeves?$t$, updated_at = now() where url = $t$https://www.trasteo.com/tradicional-s-xvi/greensleeves$t$;
update public.songs set raw_content = $t$             C
Oh, when the saints go marching in,
                                G7
oh, when the saints go marching in,
            C       C7         F
oh, Lord, I want to be in that number
         C         G7       C
when the saints go marching in.

             C
Oh, when the sun refuse to shine,
                           G7
oh, when the sun refuse to shine,
            C       C7         F
oh, Lord, I want to be in that number
         C     G7      C
when the sun refuse to shine.

             C
Oh, when the moon turns red with blood,
                                 G7
oh, when the moon turns red with blood,
            C       C7         F
oh, Lord, I want to be in that number
         C          G7       C
when the moon turns red with blood.

             C
Oh, when the trumpet sounds its call,
                                G7
oh, when the trumpet sounds its call,
            C       C7         F
oh, Lord, I want to be in that number
         C       G7         C
when the trumpet sounds its call.

             C
Oh, when the saints go marching in,
                                G7
oh, when the saints go marching in,
            C       C7         F
oh, Lord, I want to be in that number
         C         G7       C
when the saints go marching in.$t$, updated_at = now() where url = $t$https://www.trasteo.com/tradicional-gospel/when-the-saints-go-marching-in$t$;
update public.songs set raw_content = $t$  C                         G7
I come from Alabama with my banjo on my knee,
    C                      G7               C
I'm going to Louisiana, my true love for to see.
   C                                    G7
It rained all night the day I left, the weather it was dry,
    C                              G7               C
the sun so hot I froze to death; Susanna, don't you cry.

F     F      C                     G7
Oh, Susanna, oh, don't you cry for me,
      C                         G7          C
for I come from Alabama with my banjo on my knee.

  C                                 G7
I had a dream the other night, when everything was still;
  C                             G7              C
I thought I saw Susanna dear, a-coming down the hill.
    C                                    G7
The buckwheat cake was in her mouth, the tear was in her eye,
     C                               G7               C
says I, I'm coming from the South, Susanna, don't you cry.

F     F      C                     G7
Oh, Susanna, oh, don't you cry for me,
      C                         G7          C
for I come from Alabama with my banjo on my knee.

  C                                G7
I soon will be in New Orleans, and then I'll look around,
    C                           G7            C
and when I find Susanna, I will fall upon the ground.
    C                            G7
But if I do not find her, then I will surely die,
    C                               G7               C
and when I'm dead and buried, oh, Susanna, don't you cry.

F     F      C                     G7
Oh, Susanna, oh, don't you cry for me,
      C                         G7          C
for I come from Alabama with my banjo on my knee.$t$, updated_at = now() where url = $t$https://www.trasteo.com/stephen-foster-1848/oh-susanna$t$;
update public.songs set raw_content = $t$          C                       G7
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
        C           G7           C
and the one who has loved you so true.

          C                          G7
Won't you think of the valley you're leaving?
                                C
Oh, how lonely, how sad it will be!
                                   F
Oh, think of the fond heart you're breaking
        C             G7         C
and the grief you are causing to me.

         C                     G7
Come and sit by my side if you love me,
                         C
do not hasten to bid me adieu,
                           F
but remember the Red River Valley
        C           G7           C
and the one who has loved you so true.$t$, updated_at = now() where url = $t$https://www.trasteo.com/tradicional-ee-uu/red-river-valley$t$;
update public.songs set raw_content = $t$         C    C7             F       Fm
Oh, give me a home where the buffalo roam,
          C            Dm       G7
where the deer and the antelope play,
      C         C7      F            Fm
where seldom is heard a discouraging word
        C             G7         C
and the skies are not cloudy all day.

G7                C
Home, home on the range,
          Dm           G7
where the deer and the antelope play,
      C         C7      F            Fm
where seldom is heard a discouraging word
        C             G7         C
and the skies are not cloudy all day.

          C         C7        F          Fm
Where the air is so pure, the zephyrs so free,
    C          Dm        G7
the breezes so balmy and light,
     C           C7          F           Fm
that I would not exchange my home on the range
    C          G7        C
for all of the cities so bright.

G7                C
Home, home on the range,
          Dm           G7
where the deer and the antelope play,
      C         C7      F            Fm
where seldom is heard a discouraging word
        C             G7         C
and the skies are not cloudy all day.

    C        C7             F           Fm
How often at night when the heavens are bright
         C              Dm         G7
with the light from the glittering stars,
       C           C7        F          Fm
have I stood here amazed and asked as I gazed
         C       G7            C
if their glory exceeds that of ours.

G7                C
Home, home on the range,
          Dm           G7
where the deer and the antelope play,
      C         C7      F            Fm
where seldom is heard a discouraging word
        C             G7         C
and the skies are not cloudy all day.$t$, updated_at = now() where url = $t$https://www.trasteo.com/brewster-higley-1872/home-on-the-range$t$;
update public.songs set raw_content = $t$       G                       D7
Should auld acquaintance be forgot
    G                C
and never brought to mind?
       G                       D7
Should auld acquaintance be forgot
    Em      D7        G
and days of auld lang syne?

    G                  D7
For auld lang syne, my dear,
    G         C
for auld lang syne,
      G                      D7
we'll take a cup o' kindness yet
    Em      D7        G
for days of auld lang syne.

    G                                D7
And surely ye'll be your pint-stoup,
    G              C
and surely I'll be mine!
    G                            D7
And we'll take a cup o' kindness yet
    Em   D7   G
for auld lang syne.

    G                  D7
For auld lang syne, my dear,
    G         C
for auld lang syne,
      G                      D7
we'll take a cup o' kindness yet
    Em      D7        G
for days of auld lang syne.

   G                     D7
We twa hae run about the braes
    G                C
and pou'd the gowans fine;
    G                           D7
but we've wander'd mony a weary fit
     Em   D7   G
sin' auld lang syne.

    G                  D7
For auld lang syne, my dear,
    G         C
for auld lang syne,
      G                      D7
we'll take a cup o' kindness yet
    Em      D7        G
for days of auld lang syne.

    G                         D7
And there's a hand, my trusty fiere,
    G               C
and gie's a hand o' thine!
    G                             D7
And we'll tak a right gude-willie waught
    Em   D7   G
for auld lang syne.

    G                  D7
For auld lang syne, my dear,
    G         C
for auld lang syne,
      G                      D7
we'll take a cup o' kindness yet
    Em      D7        G
for days of auld lang syne.$t$, updated_at = now() where url = $t$https://www.trasteo.com/robert-burns-1788/auld-lang-syne$t$;
update public.songs set raw_content = $t$     G                            C
I've been a wild rover for many a year,
         G            D7                   G
and I've spent all my money on whiskey and beer;
                                         C
but now I'm returning with gold in great store,
      G          D7                     G
and I never will play the wild rover no more.

         D7
And it's no, nay, never,
G                  C
no, nay, never, no more,
       G             C
will I play the wild rover,
   D7        G
no never, no more.

  G                                C
I went to an alehouse I used to frequent,
      G            D7                G
and I told the landlady my money was spent;
                                        C
I asked her for credit, she answered me nay:
        G         D7                     G
«Such a custom as yours I could have any day.»

         D7
And it's no, nay, never,
G                  C
no, nay, never, no more,
       G             C
will I play the wild rover,
   D7        G
no never, no more.

  G                                  C
I took from my pocket ten sovereigns bright,
        G          D7                      G
and the landlady's eyes opened wide with delight;
                                            C
she said: «I have whiskeys and wines of the best,
        G              D7                   G
and the words that you told me were only in jest.»

         D7
And it's no, nay, never,
G                  C
no, nay, never, no more,
       G             C
will I play the wild rover,
   D7        G
no never, no more.

        G                                     C
I'll go home to my parents, confess what I've done,
         G           D7                    G
and I'll ask them to pardon their prodigal son;
                                            C
and when they've caressed me as oft-times before,
  G          D7                     G
I never will play the wild rover no more.

         D7
And it's no, nay, never,
G                  C
no, nay, never, no more,
       G             C
will I play the wild rover,
   D7        G
no never, no more.$t$, updated_at = now() where url = $t$https://www.trasteo.com/tradicional-irlanda/the-wild-rover$t$;
update public.songs set raw_content = $t$   G                      Em
As I was a-goin' over the far-famed Kerry Mountains,
  C                                G
I met with Captain Farrell and his money he was countin';
  G                              Em
I first produced my pistol and I then produced my rapier,
         C                          G
saying: «Stand and deliver, for you are a bold deceiver!»

      D7                   G
Musha ring dum a doo dum a da,
                      C
whack for my daddy-o, whack for my daddy-o,
        G       D7     G
there's whiskey in the jar.

  G                            Em
I counted out his money and it made a pretty penny,
  C                         G
I put it in my pocket and I took it home to Jenny;
    G                             Em
she sighed and she swore that she never would deceive me,
        C                              G
but the devil take the women, for they never can be easy.

      D7                   G
Musha ring dum a doo dum a da,
                      C
whack for my daddy-o, whack for my daddy-o,
        G       D7     G
there's whiskey in the jar.

  G                          Em
I went up to my chamber, all for to take a slumber,
  C                                 G
I dreamt of gold and jewels and for sure it was no wonder;
    G                             Em
but Jenny drew my charges and she filled them up with water,
     C                              G
then sent for Captain Farrell to be ready for the slaughter.

      D7                   G
Musha ring dum a doo dum a da,
                      C
whack for my daddy-o, whack for my daddy-o,
        G       D7     G
there's whiskey in the jar.

      G                          Em
'Twas early in the morning, just before I rose to travel,
   C                           G
up comes a band of footmen and likewise Captain Farrell;
  G                                 Em
I first produced my pistol, for she stole away my rapier,
      C                              G
but I couldn't shoot the water, so a prisoner I was taken.

      D7                   G
Musha ring dum a doo dum a da,
                      C
whack for my daddy-o, whack for my daddy-o,
        G       D7     G
there's whiskey in the jar.$t$, updated_at = now() where url = $t$https://www.trasteo.com/tradicional-irlanda/whiskey-in-the-jar$t$;
update public.songs set raw_content = $t$Dm
What shall we do with a drunken sailor,
C
what shall we do with a drunken sailor,
Dm
what shall we do with a drunken sailor
C            Dm
early in the morning?

Dm
Way, hay, and up she rises,
C
way, hay, and up she rises,
Dm
way, hay, and up she rises
C            Dm
early in the morning.

Dm
Put him in the longboat till he's sober,
C
put him in the longboat till he's sober,
Dm
put him in the longboat till he's sober
C            Dm
early in the morning.

Dm
Way, hay, and up she rises,
C
way, hay, and up she rises,
Dm
way, hay, and up she rises
C            Dm
early in the morning.

Dm
Shave his belly with a rusty razor,
C
shave his belly with a rusty razor,
Dm
shave his belly with a rusty razor
C            Dm
early in the morning.

Dm
Way, hay, and up she rises,
C
way, hay, and up she rises,
Dm
way, hay, and up she rises
C            Dm
early in the morning.

Dm
Put him in the scuppers with a hosepipe on him,
C
put him in the scuppers with a hosepipe on him,
Dm
put him in the scuppers with a hosepipe on him
C            Dm
early in the morning.

Dm
Way, hay, and up she rises,
C
way, hay, and up she rises,
Dm
way, hay, and up she rises
C            Dm
early in the morning.

Dm
That's what we do with a drunken sailor,
C
that's what we do with a drunken sailor,
Dm
that's what we do with a drunken sailor
C            Dm
early in the morning.$t$, updated_at = now() where url = $t$https://www.trasteo.com/tradicional-cancion-marinera/drunken-sailor$t$;
update public.songs set raw_content = $t$    C             F       C
Oh, Shenandoah, I long to see you,
 Am               F
away, you rolling river.
    C             Am      F
Oh, Shenandoah, I long to see you,
 C        G      Am
away, I'm bound away
           C    G  C
'cross the wide Missouri.

    C             F         C
Oh, Shenandoah, I love your daughter,
 Am               F
away, you rolling river.
    C                  Am      F
For her I'd cross your roaming waters,
 C        G      Am
away, I'm bound away
           C    G  C
'cross the wide Missouri.

     C                 F      C
'Tis seven years since last I saw you,
 Am               F
away, you rolling river.
     C                 Am     F
'Tis seven years since last I saw you,
 C        G      Am
away, I'm bound away
           C    G  C
'cross the wide Missouri.

    C               F        C
Oh, Shenandoah, I'm bound to leave you,
 Am               F
away, you rolling river.
    C                Am    F
Oh, Shenandoah, I'll not deceive you,
 C        G      Am
away, I'm bound away
           C    G  C
'cross the wide Missouri.$t$, updated_at = now() where url = $t$https://www.trasteo.com/tradicional-ee-uu/shenandoah$t$;
update public.songs set raw_content = $t$C                F    C
Swing low, sweet chariot,
                       G7
coming for to carry me home;
C                F    C
swing low, sweet chariot,
              G7       C
coming for to carry me home.

  C                       F          C
I looked over Jordan, and what did I see,
                       G7
coming for to carry me home?
  C              F            C
A band of angels coming after me,
              G7       C
coming for to carry me home.

C                F    C
Swing low, sweet chariot,
                       G7
coming for to carry me home;
C                F    C
swing low, sweet chariot,
              G7       C
coming for to carry me home.

   C               F      C
If you get there before I do,
                       G7
coming for to carry me home,
     C                  F            C
tell all my friends I'm coming there too,
              G7       C
coming for to carry me home.

C                F    C
Swing low, sweet chariot,
                       G7
coming for to carry me home;
C                F    C
swing low, sweet chariot,
              G7       C
coming for to carry me home.

    C                F             C
Sometimes I'm up and sometimes I'm down,
                       G7
coming for to carry me home,
    C                   F        C
but still my soul feels heavenly bound,
              G7       C
coming for to carry me home.

C                F    C
Swing low, sweet chariot,
                       G7
coming for to carry me home;
C                F    C
swing low, sweet chariot,
              G7       C
coming for to carry me home.$t$, updated_at = now() where url = $t$https://www.trasteo.com/tradicional-espiritual/swing-low-sweet-chariot$t$;
update public.songs set raw_content = $t$    C              C7                   F
Oh, Danny boy, the pipes, the pipes are calling
     C                 Am                G7
from glen to glen, and down the mountain side;
    C                  C7            F
the summer's gone, and all the roses falling,
     C                  G7            C
it's you, it's you must go and I must bide.

            G7                 F      C
But come ye back when summer's in the meadow,
   Am                F                     G7
or when the valley's hushed and white with snow;
     C               C7             F
'tis I'll be here in sunshine or in shadow,
    C             Am           G7       C
oh, Danny boy, oh Danny boy, I love you so.

    C                 C7                  F
But when ye come, and all the flowers are dying,
   C             Am              G7
if I am dead, as dead I well may be,
      C                 C7               F
ye'll come and find the place where I am lying,
    C                G7            C
and kneel and say an Ave there for me.

            G7                    F      C
And I shall hear, though soft you tread above me,
    Am                F               G7
and all my grave will warmer, sweeter be,
    C                 C7               F
for you will bend and tell me that you love me,
    C                G7                      C
and I shall sleep in peace until you come to me.$t$, updated_at = now() where url = $t$https://www.trasteo.com/frederic-weatherly-1913/danny-boy$t$;
update public.songs set raw_content = $t$          C
I'm gonna lay down my burden
down by the riverside,
            G7
down by the riverside,
            C
down by the riverside;
I'm gonna lay down my burden
down by the riverside,
    G7           C
and study war no more.

              F
I ain't gonna study war no more,
              C
I ain't gonna study war no more,
              G7           C
I ain't gonna study war no more;
              F
I ain't gonna study war no more,
              C
I ain't gonna study war no more,
              G7           C
I ain't gonna study war no more.

          C
I'm gonna lay down my sword and shield
down by the riverside,
            G7
down by the riverside,
            C
down by the riverside;
I'm gonna lay down my sword and shield
down by the riverside,
    G7           C
and study war no more.

              F
I ain't gonna study war no more,
              C
I ain't gonna study war no more,
              G7           C
I ain't gonna study war no more.

          C
I'm gonna put on my long white robe
down by the riverside,
            G7
down by the riverside,
            C
down by the riverside;
I'm gonna put on my long white robe
down by the riverside,
    G7           C
and study war no more.

              F
I ain't gonna study war no more,
              C
I ain't gonna study war no more,
              G7           C
I ain't gonna study war no more.$t$, updated_at = now() where url = $t$https://www.trasteo.com/tradicional-espiritual/down-by-the-riverside$t$;
update public.songs set raw_content = $t$C
Dashing through the snow
                    F
in a one-horse open sleigh,
                   G7
o'er the fields we go,
                 C
laughing all the way;
bells on bobtail ring,
               F
making spirits bright;
                  G7
what fun it is to ride and sing
                   C
a sleighing song tonight!

Oh, jingle bells, jingle bells,
jingle all the way!
F               C
Oh, what fun it is to ride
     D7             G7
in a one-horse open sleigh, hey!
C
Jingle bells, jingle bells,
jingle all the way!
F               C
Oh, what fun it is to ride
     G7             C
in a one-horse open sleigh!

C
A day or two ago
                     F
I thought I'd take a ride,
                    G7
and soon Miss Fanny Bright
                 C
was seated by my side;
the horse was lean and lank,
                      F
misfortune seemed his lot;
              G7
he got into a drifted bank
                 C
and we, we got upsot.

Oh, jingle bells, jingle bells,
jingle all the way!
F               C
Oh, what fun it is to ride
     D7             G7
in a one-horse open sleigh, hey!
C
Jingle bells, jingle bells,
jingle all the way!
F               C
Oh, what fun it is to ride
     G7             C
in a one-horse open sleigh!

C
Now the ground is white,
                   F
go it while you're young;
                 G7
take the girls tonight
                        C
and sing this sleighing song;
just get a bobtailed bay,
                 F
two forty as his speed,
                G7
hitch him to an open sleigh
                           C
and crack! You'll take the lead.

Oh, jingle bells, jingle bells,
jingle all the way!
F               C
Oh, what fun it is to ride
     D7             G7
in a one-horse open sleigh, hey!
C
Jingle bells, jingle bells,
jingle all the way!
F               C
Oh, what fun it is to ride
     G7             C
in a one-horse open sleigh!$t$, updated_at = now() where url = $t$https://www.trasteo.com/james-pierpont-1857/jingle-bells$t$;
update public.songs set raw_content = $t$C
Silent night, holy night,
G7           C
all is calm, all is bright
F                C
round yon virgin mother and child,
F              C
holy infant so tender and mild,
G7                C
sleep in heavenly peace,
C        G7       C
sleep in heavenly peace.

C
Silent night, holy night,
G7              C
shepherds quake at the sight;
F                   C
glories stream from heaven afar,
F                   C
heavenly hosts sing alleluia;
G7                    C
Christ the Saviour is born,
C          G7         C
Christ the Saviour is born.

C
Silent night, holy night,
G7          C
Son of God, love's pure light
F                  C
radiant beams from thy holy face,
F                  C
with the dawn of redeeming grace,
G7                  C
Jesus, Lord, at thy birth,
C      G7           C
Jesus, Lord, at thy birth.$t$, updated_at = now() where url = $t$https://www.trasteo.com/villancico-gruber-1818-letra-ingl-j-f-young/silent-night$t$;
update public.songs set raw_content = $t$    C
The Camptown ladies sing this song,
         G7
doo-dah, doo-dah,
    C
the Camptown racetrack's five miles long,
    G7      C
oh, doo-dah day.

C
Going to run all night,
F                C
going to run all day;
I'll bet my money on the bobtail nag,
         G7         C
somebody bet on the bay.

  C
I came down there with my hat caved in,
         G7
doo-dah, doo-dah,
  C
I go back home with a pocket full of tin,
    G7      C
oh, doo-dah day.

C
Going to run all night,
F                C
going to run all day;
I'll bet my money on the bobtail nag,
         G7         C
somebody bet on the bay.

    C
The long-tailed filly and the big black horse,
         G7
doo-dah, doo-dah,
     C
they fly the track and they both cut across,
    G7      C
oh, doo-dah day.

C
Going to run all night,
F                C
going to run all day;
I'll bet my money on the bobtail nag,
         G7         C
somebody bet on the bay.$t$, updated_at = now() where url = $t$https://www.trasteo.com/stephen-foster-1850/camptown-races$t$;
update public.songs set raw_content = $t$   G           C        G
My Bonnie lies over the ocean,
               A7       D7
my Bonnie lies over the sea;
   G           C        G
my Bonnie lies over the ocean,
    C             D7        G
oh, bring back my Bonnie to me.

G           C
Bring back, bring back,
D7                      G
bring back my Bonnie to me, to me;
G           C
bring back, bring back,
D7                      G
bring back my Bonnie to me.

     G          C         G
Last night as I lay on my pillow,
                A7        D7
last night as I lay on my bed,
     G          C         G
last night as I lay on my pillow,
  C              D7         G
I dreamt that my Bonnie was dead.

G           C
Bring back, bring back,
D7                      G
bring back my Bonnie to me, to me;
G           C
bring back, bring back,
D7                      G
bring back my Bonnie to me.

    G             C        G
Oh, blow ye winds over the ocean,
                  A7       D7
and blow ye winds over the sea;
    G             C        G
oh, blow ye winds over the ocean,
    C             D7        G
and bring back my Bonnie to me.

G           C
Bring back, bring back,
D7                      G
bring back my Bonnie to me, to me;
G           C
bring back, bring back,
D7                      G
bring back my Bonnie to me.$t$, updated_at = now() where url = $t$https://www.trasteo.com/tradicional-escocia/my-bonnie-lies-over-the-ocean$t$;
update public.songs set raw_content = $t$     C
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
dreadful sorry, Clementine.

          C
Light she was and like a fairy,
                          G7
and her shoes were number nine;
        C
herring boxes without topses,
        G7             C
sandals were for Clementine.

       C
Oh, my darling, oh, my darling,
                     G7
oh, my darling Clementine,
        C
you are lost and gone forever,
         G7           C
dreadful sorry, Clementine.

          C
Drove she ducklings to the water
                      G7
every morning just at nine;
        C
hit her foot against a splinter,
       G7             C
fell into the foaming brine.

       C
Oh, my darling, oh, my darling,
                     G7
oh, my darling Clementine,
        C
you are lost and gone forever,
         G7           C
dreadful sorry, Clementine.

     C
Ruby lips above the water,
                         G7
blowing bubbles soft and fine;
           C
but, alas, I was no swimmer,
     G7            C
so I lost my Clementine.

       C
Oh, my darling, oh, my darling,
                     G7
oh, my darling Clementine,
        C
you are lost and gone forever,
         G7           C
dreadful sorry, Clementine.$t$, updated_at = now() where url = $t$https://www.trasteo.com/tradicional-ee-uu/oh-my-darling-clementine$t$;
update public.songs set raw_content = $t$          C
She'll be coming 'round the mountain when she comes,
                                              G7
she'll be coming 'round the mountain when she comes,
          C                                     F
she'll be coming 'round the mountain, she'll be coming 'round the mountain,
          C                 G7                C
she'll be coming 'round the mountain when she comes.

          C
She'll be driving six white horses when she comes,
                                            G7
she'll be driving six white horses when she comes,
          C                                   F
she'll be driving six white horses, she'll be driving six white horses,
          C                 G7              C
she'll be driving six white horses when she comes.

          C
Oh, we'll all go out to meet her when she comes,
                                          G7
oh, we'll all go out to meet her when she comes,
          C                                 F
oh, we'll all go out to meet her, oh, we'll all go out to meet her,
          C             G7                C
oh, we'll all go out to meet her when she comes.

          C
She'll be wearing pink pajamas when she comes,
                                        G7
she'll be wearing pink pajamas when she comes,
          C                               F
she'll be wearing pink pajamas, she'll be wearing pink pajamas,
          C              G7             C
she'll be wearing pink pajamas when she comes.$t$, updated_at = now() where url = $t$https://www.trasteo.com/tradicional-ee-uu/she-ll-be-coming-round-the-mountain$t$;
update public.songs set raw_content = $t$C                                F   C
Michael, row the boat ashore, hallelujah,
                       G7        C G7 C
Michael, row the boat ashore, hallelu jah.

C                                 F   C
Sister, help to trim the sail, hallelujah,
                         G7       C G7 C
sister, help to trim the sail, hallelu jah.

C                                           F   C
The river is deep and the river is wide, hallelujah,
                            G7       C G7 C
milk and honey on the other side, hallelu jah.

C                                     F   C
Jordan's river is chilly and cold, hallelujah,
                            G7       C G7 C
chills the body but not the soul, hallelu jah.

C                                F   C
Michael, row the boat ashore, hallelujah,
                       G7        C G7 C
Michael, row the boat ashore, hallelu jah.$t$, updated_at = now() where url = $t$https://www.trasteo.com/tradicional-espiritual/michael-row-the-boat-ashore$t$;
update public.songs set raw_content = $t$    G        C       G
The water is wide, I can't cross o'er,
    Em      C      D7
and neither have I wings to fly;
     Em   C         G
give me a boat that can carry two,
    C                  D7       G
and both shall row, my love and I.

  G          C      G
A ship there is and she sails the sea,
      Em     C       D7
she's loaded deep as deep can be,
    Em     C           G
but not so deep as the love I'm in;
  C              D7      G
I know not how I sink or swim.

  G         C        G
I leaned my back up against an oak,
     Em     C     D7
thinking it was a trusty tree,
    Em       C        G
but first it bent and then it broke,
    C               D7      G
and so did my false love to me.

    G       C            G
Oh, love is handsome and love is fine,
    Em       C     D7
and love's a jewel while it's new,
    Em        C      G
but when it's old it groweth cold
    C                   D7      G
and fades away like the morning dew.$t$, updated_at = now() where url = $t$https://www.trasteo.com/tradicional-escocia/the-water-is-wide$t$;
update public.songs set raw_content = $t$G                            C
Farewell to you, my own true love,
     G          D7
I am going far away;
     G
I am bound for California,
      C                D7        G
and I know that I'll return some day.

   D7                 C        G
So fare thee well, my own true love,
                                  D7
and when I return, united we will be;
     G                                 C
it's not the leaving of Liverpool that grieves me,
        G               D7       G
but, my darling, when I think of thee.

       G                           C
I have shipped on a Yankee sailing ship,
     G               D7
Davy Crockett is her name,
        G
and her captain's name is Burgess,
         C                    D7     G
and they say she's a floating hell upon the main.

   D7                 C        G
So fare thee well, my own true love,
                                  D7
and when I return, united we will be;
     G                                 C
it's not the leaving of Liverpool that grieves me,
        G               D7       G
but, my darling, when I think of thee.

        G
Oh, the sun is on the harbour, love,
      C              G
and I wish I could remain,
      D7                           G
for I know it will be a long, long time
  C          D7   G
before I see you again.

   D7                 C        G
So fare thee well, my own true love,
                                  D7
and when I return, united we will be;
     G                                 C
it's not the leaving of Liverpool that grieves me,
        G               D7       G
but, my darling, when I think of thee.$t$, updated_at = now() where url = $t$https://www.trasteo.com/tradicional-cancion-marinera/the-leaving-of-liverpool$t$;
alter table public.songs enable trigger user;
commit;
