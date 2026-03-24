
// functions/src/inventory/emailTemplate.js

function getCustomerEmailHtml(data, items, recProducts = []) {
  const money = (n) => `$${Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })}`;

  const totalItemsHtml = items.map(i =>
    `<p style="margin:0; padding: 5px 0; font-size: 14px; color: #333;">${i.cantidad}x</p>`
  ).join("");

  const descItemsHtml = items.map(i =>
    `<p style="margin:0; padding: 5px 0; font-size: 14px; color: #333; font-weight: 500;">${i.nombre}</p>`
  ).join("");

  const priceItemsHtml = items.map(i =>
    `<p style="margin:0; padding: 5px 0; font-size: 14px; color: #555;">${money(i.precio)}</p>`
  ).join("");

  const totalOrderHtml = `
    <div style="font-size: 14px; color: #333; line-height: 1.8;">
      <div style="display: flex; justify-content: space-between;">
        <span>Subtotal:</span> <strong>${money(data.subtotal)}</strong>
      </div>
      <div style="display: flex; justify-content: space-between;">
        <span>Envío:</span> <strong>${money(data.shipping)}</strong>
      </div>
      ${data.discountAmount ? `
      <div style="display: flex; justify-content: space-between; color: #2e7d32;">
        <span>Descuento:</span> <strong>-${money(data.discountAmount)}</strong>
      </div>` : ''}
      <div style="margin-top: 10px; padding-top: 10px; border-top: 1px solid #eee; display: flex; justify-content: space-between; font-size: 18px;">
        <span>Total:</span> <strong>${money(data.total)}</strong>
      </div>
    </div>
  `;

  let html = `<!DOCTYPE html>
<html xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" lang="en">
<head>
	<title></title>
	<meta http-equiv="Content-Type" content="text/html; charset=utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
    <!--[if mso]><xml><w:WordDocument xmlns:w="urn:schemas-microsoft-com:office:word"><w:DontUseAdvancedTypographyReadingMail/></w:WordDocument><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch><o:AllowPNG/></o:OfficeDocumentSettings></xml><![endif]-->
	<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@300..700&amp;display=swap" rel="stylesheet" type="text/css">
	<link href="https://fonts.googleapis.com/css2?family=Alfa+Slab+One&amp;display=swap" rel="stylesheet" type="text/css">
	<style>
		* { box-sizing: border-box; }
		body { margin: 0; padding: 0; }
		a[x-apple-data-detectors] { color: inherit !important; text-decoration: inherit !important; }
		#MessageViewBody a { color: inherit; text-decoration: none; }
		p { line-height: inherit }
		.desktop_hide, .desktop_hide table { mso-hide: all; display: none; max-height: 0px; overflow: hidden; }
		.image_block img+div { display: none; }
		sup, sub { font-size: 75%; line-height: 0; }
		@media (max-width:620px) {
			.desktop_hide table.icons-inner, .social_block.desktop_hide .social-table { display: inline-block !important; }
			.icons-inner { text-align: center; }
			.icons-inner td { margin: 0 auto; }
			.image_block div.fullWidth { max-width: 100% !important; }
			.mobile_hide { display: none; }
			.row-content { width: 100% !important; }
			.stack .column { width: 100%; display: block; }
            .mobile_hide { min-height: 0; max-height: 0; max-width: 0; overflow: hidden; font-size: 0px; }
			.desktop_hide, .desktop_hide table { display: table !important; max-height: none !important; }
		}
	</style>
</head>
<body class="body" style="margin: 0; background-color: #9acbee; padding: 0; -webkit-text-size-adjust: none; text-size-adjust: none;">
<table class="nl-container" width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation" style="mso-table-lspace: 0pt; mso-table-rspace: 0pt; background-color: #9acbee;">
<tbody>
<tr>
<td>
<!-- HEADER LOGO -->
<table class="row row-1" align="center" width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation" style="mso-table-lspace: 0pt; mso-table-rspace: 0pt; background-color: #9acbee;">
<tbody><tr><td><table class="row-content stack" align="center" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background-color: #9acbee; color: #000000; width: 600px; margin: 0 auto;" width="600">
<tbody><tr><td class="column column-1" width="100%" style="font-weight: 400; text-align: left; padding-bottom: 25px; padding-top: 25px; vertical-align: top;">
<div class="alignment" align="center"><div class="fullWidth" style="max-width: 390px;"><img src="https://7acb348933.imgdist.com/pub/bfra/lksye5al/err/6ng/5nx/logo-letras.png" style="display: block; height: auto; border: 0; width: 100%;" width="390" alt="Logo"></div></div>
</td></tr></tbody></table></td></tr></tbody></table>

<!-- HERO IMAGE -->
<table class="row row-2" align="center" width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation">
<tbody><tr><td><table class="row-content stack" align="center" border="0" cellpadding="0" cellspacing="0" role="presentation" style="width: 600px; margin: 0 auto;" width="600">
<tbody><tr><td class="column column-1" width="100%" style="padding-top: 10px;">
<div class="alignment" align="center"><div class="fullWidth" style="max-width: 600px;"><img src="https://7acb348933.imgdist.com/pub/bfra/lksye5al/f13/w90/8hh/0e9ab655-2c15-43d5-a0e2-329807c95621.png" style="display: block; height: auto; border: 0; width: 100%; border-radius: 200px 200px 5px 5px;" width="600"></div></div>
</td></tr></tbody></table></td></tr></tbody></table>

<!-- GRACIAS TEXT -->
<table class="row row-3" align="center" width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation">
<tbody><tr><td><table class="row-content stack" align="center" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background-color: #4a5198; width: 600px; margin: 0 auto;" width="600">
<tbody><tr><td class="column column-1" width="100%" style="padding: 60px 50px;">
<h1 style="margin: 0; color: #fff; font-family: 'Alfa Slab One','Arial'; font-size: 88px; font-weight: 400; text-align: center;">¡Gracias!</h1>
<div style="color:#fff; font-family:Arial, sans-serif; font-size:17px; text-align:center; margin-top: 20px;">
<p style="margin: 0; margin-bottom: 16px;">¡Gracias por elegirnos para llevar un pedazo de México a tu vida!</p>
<p style="margin: 0;">Cada artesanía está hecha con tradición y corazón.<br>Gracias por apoyar lo hecho en México.</p>
</div>
<div align="center" style="margin-top: 30px;"><a href="https://www.detallemexicano.com/" style="display: inline-block; background-color: #fff; color: #150811; font-family: 'Alfa Slab One','Arial'; font-size: 24px; padding: 20px 38px; border-radius: 60px; text-decoration: none;">Visitar la tienda</a></div>
</td></tr></tbody></table></td></tr></tbody></table>

<!-- RESUMEN TITLE -->
<table class="row row-4" align="center" width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation">
<tbody><tr><td><table class="row-content stack" align="center" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background-color: #4a5198; width: 600px; margin: 0 auto;" width="600">
<tbody><tr><td class="column column-1" width="100%" style="padding: 30px 50px;">
<h2 style="margin: 0; color: #fff; font-family: 'Alfa Slab One','Arial'; font-size: 40px; font-weight: 400; text-align: center;">Resumen de tu compra</h2>
</td></tr></tbody></table></td></tr></tbody></table>

<!-- ORDER DETAILS -->
<table class="row row-5" align="center" width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation">
<tbody><tr><td><table class="row-content stack" align="center" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background-color: #4a5198; width: 600px; margin: 0 auto;" width="600">
<tbody><tr>
<td class="column column-1" width="20%" style="padding: 5px; vertical-align: top;">
<div style="font-family:Space Grotesk, Georgia; text-align:center; color:white;">{{TOTAL_ITEMS_HTML}}</div>
</td>
<td class="column column-2" width="60%" style="padding: 5px; vertical-align: top;">
<div style="font-family:Space Grotesk, Georgia; text-align:center; color:white;">{{DESCRIPTION_ITEM_HTML}}</div>
</td>
<td class="column column-3" width="20%" style="padding: 5px; vertical-align: top;">
<div style="font-family:Space Grotesk, Georgia; text-align:center; color:white;">{{PRICE_ITEMS_HTML}}</div>
</td>
</tr></tbody></table></td></tr></tbody></table>

<!-- TOTALS -->
<table class="row row-6" align="center" width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation">
<tbody><tr><td><table class="row-content stack" align="center" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background-color: #4a5198; border-radius: 1px 1px 100px 100px; width: 600px; margin: 0 auto;" width="600">
<tbody><tr>
<td width="50%"></td>
<td width="50%" style="padding: 24px 50px 24px 0;">
<div style="background: white; padding: 15px; border-radius: 12px;">{{TOTAL_ORDER_HTML}}</div>
</td>
</tr></tbody></table></td></tr></tbody></table>

<!-- RECOMMENDATIONS HEADER -->
<table class="row row-8" align="center" width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation">
<tbody><tr><td><table class="row-content stack" align="center" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background-color: #4a5198; border-radius: 100px 100px 0 0; width: 600px; margin: 0 auto;" width="600">
<tbody><tr><td class="column column-1" width="100%" style="padding: 48px 50px;">
<h2 style="margin: 0; color: #fff; font-family: 'Alfa Slab One','Arial'; font-size: 40px; font-weight: 400; text-align: center;">Nuestros productos</h2>
<p style="color:#fff; font-family:Arial, sans-serif; font-size:18px; text-align:center; margin-top:20px;">Descubre nuestros productos, piezas únicas de artesanía mexicana.</p>
</td></tr></tbody></table></td></tr></tbody></table>

<!-- REC ROW IMAGE -->
<table class="row row-9" align="center" width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation">
<tbody><tr><td><table class="row-content stack" align="center" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background-color: #4a5198; width: 600px; margin: 0 auto;" width="600">
<tbody><tr>
<td width="50%" style="padding: 10px;"><div align="center">{{rec_image}}</div></td>
<td width="50%" style="padding: 10px;"><div align="center">{{rec_image}}</div></td>
</tr></tbody></table></td></tr></tbody></table>

<!-- REC ROW TITLE -->
<table class="row row-11" align="center" width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation">
<tbody><tr><td><table class="row-content stack" align="center" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background-color: #4a5198; width: 600px; margin: 0 auto;" width="600">
<tbody><tr>
<td width="50%" style="padding: 5px;"><div align="center" style="font-family:Space Grotesk, Georgia;">{{rec_title}}</div></td>
<td width="50%" style="padding: 5px;"><div align="center" style="font-family:Space Grotesk, Georgia;">{{rec_title}}</div></td>
</tr></tbody></table></td></tr></tbody></table>

<!-- REC ROW PRICE -->
<table class="row row-10" align="center" width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation">
<tbody><tr><td><table class="row-content stack" align="center" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background-color: #4a5198; width: 600px; margin: 0 auto;" width="600">
<tbody><tr>
<td width="50%" style="padding: 5px;"><div align="center" style="font-family:Space Grotesk, Georgia;">{{rec_price}}</div></td>
<td width="50%" style="padding: 5px;"><div align="center" style="font-family:Space Grotesk, Georgia;">{{rec_price}}</div></td>
</tr></tbody></table></td></tr></tbody></table>

<!-- REC ROW URL -->
<table class="row row-12" align="center" width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation">
<tbody><tr><td><table class="row-content stack" align="center" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background-color: #4a5198; border-radius: 0 0 100px 100px; width: 600px; margin: 0 auto;" width="600">
<tbody><tr>
<td width="50%" style="padding: 20px;"><div align="center">{{rec_url}}</div></td>
<td width="50%" style="padding: 20px;"><div align="center">{{rec_url}}</div></td>
</tr></tbody></table></td></tr></tbody></table>

<!-- FOOTER -->
<table class="row row-13" align="center" width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation">
<tbody><tr><td><table class="row-content stack" align="center" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background-color: #9acbee; width: 600px; margin: 0 auto;" width="600">
<tbody><tr><td class="column column-1" width="100%" style="padding: 60px 0; text-align: center;">
<img src="https://7acb348933.imgdist.com/pub/bfra/lksye5al/err/6ng/5nx/logo-letras.png" width="240" style="display:block; margin: 0 auto;">
<div style="margin-top: 20px;">
 <a href="https://www.facebook.com/detallemexicanooficial"><img src="https://app-rsrc.getbee.io/public/resources/social-networks-icon-sets/t-only-logo-white/facebook@2x.png" width="32"></a>
 <a href="https://www.instagram.com/detalle_mexicano/"><img src="https://app-rsrc.getbee.io/public/resources/social-networks-icon-sets/t-only-logo-white/instagram@2x.png" width="32"></a>
</div>
<div style="margin-top: 20px; color: white; font-family: Arial;">
  <a href="#" style="color: white; text-decoration: none;">Términos y condiciones</a> | <a href="#" style="color: white; text-decoration: none;">Privacidad</a>
</div>
</td></tr></tbody></table></td></tr></tbody></table>

</td></tr></tbody></table>
</body></html>`;

  html = html
    .replace("{{TOTAL_ITEMS_HTML}}", totalItemsHtml)
    .replace("{{DESCRIPTION_ITEM_HTML}}", descItemsHtml)
    .replace("{{PRICE_ITEMS_HTML}}", priceItemsHtml)
    .replace("{{TOTAL_ORDER_HTML}}", totalOrderHtml);

  if (recProducts.length > 0) {
    const p1 = recProducts[0];
    const p2 = recProducts[1] || recProducts[0];

    const generatePart = (p) => ({
      img: `<img src="${p.imagen || 'https://via.placeholder.com/150'}" style="display: block; width: 100%; max-width: 150px; border-radius: 8px;" width="150" alt="${p.nombre}">`,
      price: `<p style="margin:0; font-size:16px; font-weight:bold; color:white;">${money(p.precio)}</p>`,
      title: `<p style="margin:0; font-size:14px; line-height:1.2; color:white;">${p.nombre}</p>`,
      url: `<a href="https://detallemexicano.com/" style="display:inline-block; background:white; color:#4a5198; padding:5px 15px; border-radius:20px; font-weight:bold; text-decoration:none; font-size:12px;">VER MÁS</a>`
    });

    const parts1 = generatePart(p1);
    const parts2 = generatePart(p2);

    html = html.replace("{{rec_image}}", parts1.img).replace("{{rec_image}}", parts2.img);
    html = html.replace("{{rec_price}}", parts1.price).replace("{{rec_price}}", parts2.price);
    html = html.replace("{{rec_title}}", parts1.title).replace("{{rec_title}}", parts2.title);
    html = html.replace("{{rec_url}}", parts1.url).replace("{{rec_url}}", parts2.url);
  } else {
    html = html.replace(/{{rec_\w+}}/g, "");
  }

  return html;
}

// Versión Manual (Recibo / Ticket)
function getManualEmailHtml(data, items) {
  const money = (n) => `$${Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN`;

  // Items Rows
  const itemsHtml = items.map(i => `
        <tr style="border-bottom: 1px solid rgba(255,255,255,0.2);">
            <td align="left" style="color: white; font-family: Arial, sans-serif;">${i.cantidad} u. ${i.nombre}</td>
            <td align="right" style="color: white; font-family: Arial, sans-serif;">${money(i.precio * i.cantidad)}</td>
        </tr>
    `).join("");

  const deliveryDate = data.deliveryDate || data.date || "Fecha por definir";
  const deliveryAddress = data.address?.full || data.address || data.destination || "Dirección pendiente";
  const message = data.dedicatoria || data.message || "Sin mensaje";

  return `<!DOCTYPE html>
<html xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" lang="en">
<head>
	<title>Recibo Detalle Mexicano</title>
	<meta http-equiv="Content-Type" content="text/html; charset=utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
	<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@300..700&display=swap" rel="stylesheet" type="text/css">
	<link href="https://fonts.googleapis.com/css2?family=Alfa+Slab+One&display=swap" rel="stylesheet" type="text/css">
	<style>
		* { box-sizing: border-box; }
		body { margin: 0; padding: 0; background-color: #9acbee; font-family: Arial, sans-serif; }
		.row-content { width: 600px; margin: 0 auto; background-color: #4a5198; }
		table { border-collapse: collapse; }
		img { border: 0; display: block; outline: none; text-decoration: none; }
		@media (max-width:620px) { .row-content { width: 100% !important; } }
	</style>
</head>
<body>
	<table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color: #9acbee;">
		<tr>
			<td>
				<table class="row-content" align="center" border="0" cellpadding="0" cellspacing="0" style="background-color: #9acbee;">
					<tr>
						<td style="padding: 25px 0; text-align: center;">
							<img src="https://7acb348933.imgdist.com/pub/bfra/lksye5al/err/6ng/5nx/logo-letras.png" width="390" style="margin: 0 auto;">
						</td>
					</tr>
				</table>

				<table class="row-content" align="center" border="0" cellpadding="0" cellspacing="0">
					<tr>
						<td>
							<img src="https://7acb348933.imgdist.com/pub/bfra/lksye5al/f13/w90/8hh/0e9ab655-2c15-43d5-a0e2-329807c95621.png" width="600" style="border-radius: 200px 200px 5px 5px;">
						</td>
					</tr>
				</table>

				<table class="row-content" align="center" border="0" cellpadding="0" cellspacing="0" style="background-color: #4a5198;">
					<tr>
						<td style="padding: 50px; text-align: center; color: #ffffff;">
							<h1 style="font-family: 'Alfa Slab One', Arial; font-size: 50px; margin: 0;">¡Gracias!</h1>
							<p style="font-size: 18px; margin-top: 20px;">Por elegirnos para llevar un pedazo de México a tu vida.</p>
							
							<table width="100%" border="0" cellpadding="10" style="margin-top: 30px; border: 1px solid rgba(255,255,255,0.2);">
								${itemsHtml}
								<tr>
									<td align="left" style="color: white;">Costo de Envío</td>
									<td align="right" style="color: white;">${money(data.shipping)}</td>
								</tr>
                                ${data.discountAmount ? `
								<tr style="color: #ffe082;">
									<td align="left">Descuento</td>
									<td align="right">-${money(data.discountAmount)}</td>
								</tr>` : ''}
								<tr>
									<td align="left" style="font-size: 22px; color: white;"><strong>TOTAL</strong></td>
									<td align="right" style="font-size: 22px; color: white;"><strong>${money(data.total)}</strong></td>
								</tr>
							</table>
						</td>
					</tr>

					<tr>
						<td style="padding: 0 50px 40px 50px; color: #ffffff; text-align: left;">
							<div style="background-color: rgba(0,0,0,0.2); padding: 20px; border-radius: 15px;">
								<p><strong>📍 Entrega:</strong> ${deliveryAddress}</p>
								<p><strong>📅 Fecha:</strong> ${deliveryDate}</p>
								<p><strong>💌 Mensaje:</strong> <em>"${message}"</em></p>
							</div>
						</td>
					</tr>
				</table>

				<table class="row-content" align="center" border="0" cellpadding="0" cellspacing="0" style="background-color: #9acbee;">
					<tr>
						<td style="padding: 40px 0; text-align: center; color: #ffffff;">
							<img src="https://7acb348933.imgdist.com/pub/bfra/lksye5al/err/6ng/5nx/logo-letras.png" width="200" style="margin: 0 auto; opacity: 0.8;">
							<p style="font-size: 12px; margin-top: 15px;">© 2026 Detalle Mexicano. Hecho con ❤️ en México.</p>
						</td>
					</tr>
				</table>
			</td>
		</tr>
	</table>
</body>
</html>`;
}

module.exports = { getCustomerEmailHtml, getManualEmailHtml };
