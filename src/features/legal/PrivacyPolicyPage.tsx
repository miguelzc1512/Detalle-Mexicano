import React from "react";

export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-10 text-neutral-800">
      {/* SEO básico sin librerías */}
      <title>Política de Privacidad y Términos - Detalle Mexicano</title>
      <meta name="robots" content="index,follow" />

      {/* Encabezado */}
      <header className="mb-8">
        <h1 className="text-3xl font-bold text-[#003C56] text-center">
          Aviso de Privacidad
        </h1>
      </header>

      {/* Índice opcional */}
      <nav aria-label="Índice" className="mb-10 border rounded-lg p-4">
        <p className="font-medium mb-2">Contenido</p>
        <ul className="list-disc pl-6 space-y-1">
          <li><a href="#comunicaciones" className="underline">Comunicaciones</a></li>
          <li><a href="#derechos-eliminacion" className="underline">Derechos de eliminación de datos personales</a></li>
          <li><a href="#terminos" className="underline">Términos y Condiciones</a></li>
          <li><a href="#uso-detalle" className="underline">Uso de Detalle Mexicano</a></li>
          <li><a href="#aceptacion-uso" className="underline">Aceptación de uso</a></li>
          <li><a href="#cupones" className="underline">Uso de cupones y promociones</a></li>
          <li><a href="#precio-pago" className="underline">Precio y pago</a></li>
          <li><a href="#revocacion" className="underline">Derecho de revocación de la compra</a></li>
          <li><a href="#marca" className="underline">Marca</a></li>
          <li><a href="#servicios-corporativos" className="underline">Servicios corporativos</a></li>
          <li><a href="#garantia" className="underline">Política de garantía</a></li>
          <li><a href="#cobertura" className="underline">Cobertura</a></li>
          <li><a href="#reclamaciones" className="underline">Reclamaciones y entregas</a></li>
          <li><a href="#destinatario" className="underline">Destinatario no se encuentra en domicilio</a></li>
        </ul>
      </nav>

      {/* Aviso de Privacidad */}
      <section id="comunicaciones" className="prose max-w-none">
        <h2 className="text-2xl font-semibold text-[#003C56]">Comunicaciones</h2>
        <p>
          Cualquier tipo de información que el usuario envíe a través de nuestra página web o de
          algún otro medio pertenecerá a Detalle Mexicano de forma automática y la empresa podrá
          hacer uso de esta información. De igual manera, Detalle Mexicano podrá publicar o utilizar
          el nombre del usuario que envíe dicha comunicación abiertamente. Opiniones,
          informaciones o comunicados de parte de usuarios con perfiles falsos no serán tomados
          en cuenta.
        </p>
      </section>

      <section id="derechos-eliminacion" className="prose max-w-none">
        <h2 className="text-2xl font-semibold text-[#003C56]">
          Derechos de eliminación de datos personales
        </h2>
        <p>
          El titular de la información tiene derecho a solicitar la eliminación definitiva de todos sus
          datos personales. Para ejercer el derecho de eliminación de datos personales el titular
          deberá enviar un correo a:{" "}
          <a href="mailto:contacto@detallemexicano.com" className="underline">
            contacto@detallemexicano.com
          </a>.
        </p>
        <p>Este correo deberá contener lo siguiente:</p>
        <ul className="list-disc pl-6">
          <li>El nombre, domicilio del titular y medio de contacto para recibir la respuesta.</li>
          <li>Documentos que acrediten su identidad (INE, Pasaporte, etc.).</li>
          <li>Descripción clara de los datos personales que desea eliminar.</li>
        </ul>
        <p>
          Detalle Mexicano resolverá la solicitud en un plazo máximo de 30 días hábiles a partir de
          la fecha de consulta. Si no es posible responder su reclamo dentro del término
          mencionado, le haremos saber la situación y la explicación del retraso.
        </p>
      </section>

      {/* Términos y Condiciones */}
      <section id="terminos" className="mt-12">
        <h1 className="text-3xl font-bold text-[#003C56] text-center mb-6">
          Términos y Condiciones
        </h1>
        <p>
          Bienvenidos a Detalle Mexicano — Envío de Regalos auténticos mexicanos.
        </p>
        <p>
          Antes de utilizar el sitio web, te recomendamos leer cuidadosamente cada uno de los
          apartados de este comunicado. Al utilizar el sitio estarás confirmando automáticamente
          que entiendes y aceptas los términos y condiciones de uso. Si no estás de acuerdo con
          estos términos, no podrás utilizar el sitio web de Detalle Mexicano, este se reserva el
          derecho de cambiar, modificar, eliminar o adecuar cualquier parte de estos términos y
          condiciones de uso en cualquier momento sin el consentimiento de los usuarios. Es tu
          deber como usuario revisar periódicamente las modificaciones en esta sección para estar
          al tanto de las actualizaciones. El uso continuo de nuestro portal implica aceptar estos
          cambios de manera automática.
        </p>
      </section>

      <section id="uso-detalle" className="prose max-w-none">
        <h2 className="text-2xl font-semibold text-[#003C56]">Uso de Detalle Mexicano</h2>
        <p>
          Para utilizar nuestro sitio web y medios electrónicos deberás tener al menos 18 años de
          edad. De ser menor de edad, el usuario deberá estar bajo la supervisión de un padre o
          tutor legal. El usuario de Detalle Mexicano no deberá compartir información de su cuenta
          con ningún tercero y la generación de órdenes a una cuenta por medio de un usuario que
          no sea el titular deberá ser previamente autorizada por el titular de la cuenta. Para esto un
          agente de ventas de Detalle Mexicano podrá contactar y aprobar o desaprobar dichas
          compras en el sitio.
        </p>
        <p>
          Todo el contenido presentado en el sitio es sólo para fines informativos. Las imágenes,
          diseños y fotografías presentadas en la página son de uso EXCLUSIVO de Detalle
          Mexicano. Detalle Mexicano se reserva el derecho de eliminar usuarios o negar el servicio
          a cuentas, empresas o personas físicas que se sorprendan haciendo uso de estas
          imágenes, diseños y fotografías.
        </p>
        <p>
          Para obtener el servicio de Detalle Mexicano el usuario deberá llenar formularios de
          suscripciones o registros los cuales deberán ser llenados de forma obligatoria para
          efectuar la entrega de los regalos. Al utilizar el sitio el usuario se compromete a compartir
          información certera y verdadera. Cada usuario es responsable de mantener resguardada
          la información de su cuenta y siempre tiene la opción de modificar la información en
          cualquier momento. El usuario deberá notificar a Detalle Mexicano al detectar cualquier
          uso indebido de su cuenta, de lo contrario Detalle Mexicano no se hará responsable por
          daños, desacuerdos y acciones no aprobadas por el titular de la cuenta.
        </p>
        <p>
          Durante el proceso de registro de una nueva cuenta, el usuario tendrá la opción de
          aceptar o no aceptar ser parte del Servicio de Correos Promocionales y Boletines
          Informativos de Detalle Mexicano. El usuario tendrá siempre la opción de cancelar la
          suscripción a estos correos promocionales en cualquier momento. Al compartir su correo
          electrónico Detalle Mexicano se reserva el derecho de hacer uso del mismo para obtener
          cualquier tipo de información por medio de encuestas de servicio, dinámicas, entre otras.
        </p>
      </section>

      <section id="aceptacion-uso" className="prose max-w-none">
        <h2 className="text-2xl font-semibold text-[#003C56]">Aceptación de uso</h2>
        <p>
          En algunas ocasiones algunas órdenes no serán procesadas por incumplimiento de
          requisitos para efectuarla.
        </p>
        <p>
          Detalle Mexicano se reserva el derecho de cancelar, modificar o denegar este servicio
          cuando se sospeche de actividad fraudulenta, comisión de delito o atentado contra la
          moral.
        </p>
        <p>
          Detalle Mexicano en algunos casos solicitará información a los usuarios para
          complementar o efectuar la entrega efectiva de la orden. Si el usuario no desea compartir
          la información extra solicitada por la empresa, Detalle Mexicano podrá negar o cancelar el
          servicio solicitado.
        </p>
        <p>
          Detalle Mexicano se reserva el derecho de cancelar pedidos que incluyan únicamente
          productos adicionales que no formen parte de ningún paquete. En caso de que esta
          situación ocurra, nos comprometemos a contactar al cliente de manera oportuna para
          explicar las circunstancias, realizar los ajustes necesarios y garantizar la mejor solución
          posible, priorizando siempre su satisfacción.
        </p>
      </section>

      <section id="cupones" className="prose max-w-none">
        <h2 className="text-2xl font-semibold text-[#003C56]">Uso de cupones y promociones</h2>
        <p>
          A continuación, se encuentran los términos y condiciones generales que se aplican a
          todos los cupones y códigos de promoción (a menos que se indique explícitamente en sus
          términos y condiciones):
        </p>
        <ul className="list-disc pl-6">
          <li>Se podrá utilizar únicamente un código de promoción por transacción.</li>
          <li>
            Detalle Mexicano se reserva el derecho de cancelar cualquier pedido si se sospecha de
            fraude o actividad similar, al igual que en caso de que el monto descontado sea mayor al
            especificado en los términos del cupón.
          </li>
          <li>
            Los cupones son válidos únicamente por un tiempo limitado. Detalle Mexicano se reserva
            el derecho de modificar o cancelar los cupones en cualquier momento.
          </li>
          <li>
            Los códigos de promoción no aplican sobre el costo del envío, a menos que se indique
            explícitamente en sus términos y condiciones.
          </li>
          <li>
            Los códigos de promoción que regalan productos son válidos hasta agotar existencias
            destinadas al propósito de la promoción.
          </li>
        </ul>
      </section>

      <section id="precio-pago" className="prose max-w-none">
        <h2 className="text-2xl font-semibold text-[#003C56]">Precio y pago</h2>
        <p>
          El precio de los Productos, así como los medios y modalidades de pago, están
          detallados en el Sitio Web. A efectos de la emisión de la respectiva factura, el Cliente
          se compromete a brindar los datos que fueran requeridos por Detalle Mexicano en el
          proceso de compra en el Sitio Web. En ningún caso podrá el Cliente reclamar a Detalle
          Mexicano ningún reintegro por pagos realizados por el Cliente directamente al Prestador.
        </p>
      </section>

      <section id="revocacion" className="prose max-w-none">
        <h2 className="text-2xl font-semibold text-[#003C56]">Derecho de revocación de la compra</h2>
        <p>
          En caso de compras realizadas a través del sitio web, el cliente contará con el derecho de
          revocar la compra hasta 24 horas antes del día de entrega del producto. El reembolso de
          dinero se realizará a la misma cuenta utilizada para efectuar la compra y será procesado
          en un plazo máximo de 7 días hábiles, descontando las comisiones que se hayan
          generado debido al traspaso de dinero por PayPal.
        </p>
        <p>
          En caso de que haya pasado el plazo establecido para realizar cualquier cambio o
          cancelación, NO se podrá realizar un reembolso. Sin embargo, podrás cambiar la
          dirección de envío para que el paquete llegue a tu domicilio o a otro destino de tu
          elección.
        </p>
      </section>

      <section id="marca" className="prose max-w-none">
        <h2 className="text-2xl font-semibold text-[#003C56]">Marca</h2>
        <p>
          Todos los derechos de propiedad intelectual, ya sean registrados o no registrados en el
          sitio, el contenido, imágenes, información, fotografías, logos, isologos, copys, nombres de
          familias o categorías, diseño web, sonidos, multimedia, software, código fuente, entre
          otros, subyacen y pertenecen a DetalleMexicano.com.
        </p>
        <p>
          Estos términos de uso se rigen por la legislación vigente en México. Ambas partes se
          comprometen a someterse a la jurisdicción de los tribunales en México y de renunciar a
          cualquier objeción sobre la base de lugar.
        </p>
        <p>
          Si el usuario no está de acuerdo con cualquiera de los puntos antes mencionados,
          términos, condiciones, reglas, políticas o prácticas de uso del sitio de DetalleMexicano.com
          deberá dejar de utilizar el sitio y optar por dejar de requerir los servicios de la empresa,
          pues no se harán ni se alterarán estas condiciones ante las situaciones presentadas con
          los usuarios.
        </p>
      </section>

      <section id="servicios-corporativos" className="prose max-w-none">
        <h2 className="text-2xl font-semibold text-[#003C56]">Servicios corporativos</h2>
        <p>
          Una vez que un pedido ha sido facturado, no es posible realizar un reembolso en caso de
          cancelación. Entendemos que pueden surgir circunstancias inesperadas, por lo que
          estamos aquí para ayudarte a encontrar la mejor solución.
        </p>
        <p>
          En lugar de cancelar el pedido, te sugerimos considerar la opción de solicitar un cambio
          de dirección en caso de que necesites ajustar la entrega. Ten en cuenta que este cambio
          puede generar un retraso de hasta un día en la entrega, pero nos aseguraremos de que el
          pedido llegue a la ubicación correcta, evitando pérdidas y garantizando tu satisfacción.
        </p>
        <p>
          Si deseas solicitar una factura por tu compra, deberás hacerlo dentro del mismo mes en
          que se realizó la transacción. Una vez concluido el mes en que se efectuó la compra, no
          será posible emitir ninguna factura, sin excepciones. Te recomendamos realizar tu
          solicitud con anticipación para garantizar el cumplimiento de este requisito.
        </p>
        <p>
          En caso de que la entrega no sea posible por alguna razón que compete a la empresa y
          el pedido sea considerado como &quot;servicio no entregado&quot;, reembolsaremos el pago que
          realizaste y te ofreceremos un cupón del 30% de descuento para que lo utilices en tu
          próxima compra. Queremos asegurarnos de que recibas el mejor servicio y apoyo posible,
          incluso en situaciones imprevistas.
        </p>
        <p>
          Sin embargo, si la imposibilidad de entrega se debe a circunstancias fuera de nuestro
          control, como condiciones climáticas adversas (fuertes lluvias, inundaciones, temblores),
          manifestaciones, cierres viales u otras situaciones similares, el cupón no será aplicable.
          En estos casos, nos comprometemos a entregar tu paquete lo antes posible, una vez que
          las condiciones permitan reanudar el servicio con normalidad.
        </p>
        <p>
          Si necesitas realizar un cambio de dirección o tienes alguna otra consulta relacionada con
          tu pedido, por favor, comunícate con nuestro equipo de atención al cliente lo antes
          posible{" "}
          <a href="mailto:contacto@detallemexicano.com" className="underline">
            contacto@detallemexicano.com
          </a>
          . Ten en cuenta que, en caso de solicitar un cambio de dirección, el pedido podrá
          retrasarse un día. Estamos comprometidos a brindarte una experiencia satisfactoria y a
          encontrar la mejor solución para ti.
        </p>
      </section>

      <section id="garantia" className="prose max-w-none">
        <h2 className="text-2xl font-semibold text-[#003C56]">Política de garantía</h2>
        <p>
          Nos preocupamos por brindarte el mejor servicio y la mejor experiencia de compra y envío
          de regalos de ocasión. Flores frescas, programación de envíos, servicio al cliente y
          garantía de calidad 100% es nuestro compromiso en todas y cada una de nuestras
          entregas.
        </p>
        <p>
          Debido a nuestro proceso de entrega no es posible brindarle un tiempo estimado u hora
          exacta de entrega. Lo que sí podemos asegurar es que se respetará el horario que
          escogió al realizar el pedido y nos contactaremos con el cliente o el destinatario para
          asegurar la entrega.
        </p>
        <p>
          Debido a la logística de la entrega y que cada zona cuenta con diferente disponibilidad es
          necesario hacer un pedido por domicilio.
        </p>
      </section>

      <section id="cobertura" className="prose max-w-none">
        <h2 className="text-2xl font-semibold text-[#003C56]">Cobertura</h2>
        <p>Por ahora solo contamos con cobertura dentro de:</p>

        <h3 className="text-xl font-semibold mt-4">Estado de México</h3>
        <ul className="list-disc pl-6">
          <li>Naucalpan de Juárez</li>
          <li>Atizapán de Zaragoza</li>
          <li>Tlalnepantla de Baz</li>
          <li>Huixquilucan</li>
          <li>Cuautitlán Izcalli</li>
        </ul>

        <h3 className="text-xl font-semibold mt-4">Ciudad de México</h3>
        <ul className="list-disc pl-6">
          <li>Cuajimalpa de Morelos</li>
          <li>Miguel Hidalgo</li>
          <li>Azcapotzalco</li>
          <li>Cuauhtémoc</li>
          <li>Álvaro Obregón</li>
          <li>Gustavo A. Madero</li>
        </ul>
      </section>

      <section id="reclamaciones" className="prose max-w-none">
        <h2 className="text-2xl font-semibold text-[#003C56]">Reclamaciones y entregas</h2>
        <p>
          En caso de que tu arreglo o regalo llegue dañado o incompleto, te pedimos que te pongas
          en contacto con nosotros lo antes posible y nos envíes fotografías que evidencien la
          inconformidad.
        </p>
        <p>
          Es indispensable que nos informes sobre cualquier problema dentro de las primeras 5
          horas posteriores a la recepción de tu paquete. Si no recibimos esta información en dicho
          plazo, no podremos hacernos responsables por los daños o por la entrega incompleta del
          pedido.
        </p>
        <p>
          Nuestro compromiso es encontrar la solución que más te favorezca, brindándote siempre
          el mejor servicio y asegurándonos de que tu experiencia con nosotros sea satisfactoria.
        </p>
        <p>
          Debido a que nuestros productos son elaborados de manera artesanal, es posible que
          presenten ligeras variaciones en comparación con las imágenes mostradas en las
          fotografías. Estas diferencias reflejan la autenticidad y el trabajo único de nuestros
          artesanos, lo que hace que cada pieza sea especial y exclusiva.
        </p>
      </section>

      <section id="destinatario" className="prose max-w-none">
        <h2 className="text-2xl font-semibold text-[#003C56]">Destinatario no se encuentra en domicilio</h2>
        <p>
          a) La primera opción de nuestro chofer será revisar si se puede dejar con alguien cercano
          ya sea algún compañero de trabajo, en recepción o caseta.
        </p>
        <p>
          b) Si no tenemos éxito en alguna de las opciones anteriores, nuestro chofer intentará
          contactarte para resolver la situación. (En caso de que la dirección sea un hospital u hotel,
          Detalle Mexicano se tendrá que apegar a las políticas de recepción de dicho
          establecimiento).
        </p>
        <p>
          c) En dado caso que no sea posible ninguna de las opciones anteriores, se hará un cobro
          adicional por la reprogramación de la entrega. El monto que se cobrará será el
          correspondiente al costo de envío vigente en ese momento. Cuando tu pedido pase a un
          estatus de Reprogramación, recibirás una notificación por correo electrónico informándote
          y pidiéndote que elijas uno de los horarios disponibles para programar el segundo intento
          de entrega. Recuerda que tienes 48 horas para realizar la reprogramación de tu pedido,
          así que selecciona la opción que más te convenga.
        </p>
        <p>
          En fechas especiales como 14 de Febrero y 10 de Mayo, el correo electrónico de Pedido
          No entregado puede llegar después de las 8:00 PM o al día siguiente.
        </p>

        <p className="font-semibold mt-6">
          Te damos las gracias por escoger nuestros servicios. Todo el equipo de Detalle Mexicano.
        </p>
      </section>
    </main>
  );
}
