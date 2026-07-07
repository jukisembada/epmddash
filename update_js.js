const fs = require('fs');
let js = fs.readFileSync('app.js', 'utf8');

// Replace showToast calls with translations where possible
js = js.replace(/showToast\('Anda telah keluar dari sistem\.', 'normal'\);/g, "showToast(typeof translateStr === 'function' ? translateStr('msg_logout') : 'Anda telah keluar dari sistem.', 'normal');");
js = js.replace(/showToast\('Selamat datang kembali, ' \+ user\.name \+ '!', 'success'\);/g, "showToast((typeof translateStr === 'function' ? translateStr('msg_welcome') : 'Selamat datang kembali, ') + user.name + '!', 'success');");
js = js.replace(/errDiv\.textContent = "Email harus menggunakan domain korporat @antam.com";/g, 'errDiv.textContent = typeof translateStr === "function" ? translateStr("err_email_domain") : "Email harus menggunakan domain korporat @antam.com";');
js = js.replace(/errDiv\.textContent = "Akun Anda belum disetujui oleh Superadmin\. Silakan hubungi Superadmin\.";/g, 'errDiv.textContent = typeof translateStr === "function" ? translateStr("err_not_approved") : "Akun Anda belum disetujui oleh Superadmin. Silakan hubungi Superadmin.";');
js = js.replace(/errDiv\.textContent = "Email atau password salah\.";/g, 'errDiv.textContent = typeof translateStr === "function" ? translateStr("err_invalid_creds") : "Email atau password salah.";');
js = js.replace(/errDiv\.textContent = "Silakan pilih salah satu Stream \(Nikel, Emas, Bauksit, Geoteknik\)";/g, 'errDiv.textContent = typeof translateStr === "function" ? translateStr("err_select_stream") : "Silakan pilih salah satu Stream (Nikel, Emas, Bauksit, Geoteknik)";');
js = js.replace(/errDiv\.textContent = "Email ini sudah terdaftar\.";/g, 'errDiv.textContent = typeof translateStr === "function" ? translateStr("err_email_exists") : "Email ini sudah terdaftar.";');
js = js.replace(/showToast\("Permintaan registrasi berhasil dikirim ke Superadmin!", "success"\);/g, 'showToast(typeof translateStr === "function" ? translateStr("msg_reg_success") : "Permintaan registrasi berhasil dikirim ke Superadmin!", "success");');


fs.writeFileSync('app.js', js, 'utf8');
console.log('done app.js');
