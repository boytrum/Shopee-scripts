// ====== THỐNG KÊ SHOPEE – THÁNG X, CHỈ ĐƠN GIAO THÀNH CÔNG ======

// Biến tổng
var tongDonHang = 0;
var tongTienTietKiem = 0;
var tongTienHang = 0;
var tongTienHangChuaGiam = 0;
var tongTienHoan = 0;
var tongSanPhamDaMua = 0;

// Danh sách chi tiết để in bảng
var bangChiTiet = [];

// Phân trang
var offset = 0;
var si = 20;

// -------- Helpers thời gian & format --------
function getTimeRangeForMonth(thang = 10, nam = (new Date()).getFullYear()) {
  var start = new Date(nam, thang - 1, 1, 0, 0, 0);
  var end   = new Date(nam, thang, 1, 0, 0, 0);
  return {
    startSec: Math.floor(start.getTime() / 1000),
    endSec:   Math.floor(end.getTime() / 1000)
  };
}
function toVNDate(sec) {
  if (!sec) return '';
  return new Date(sec * 1000).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
}
function pxgPrice(number, fixed = 0) {
  if (isNaN(number)) return 0;
  number = Number(number).toFixed(fixed);
  let delimeter = ',';
  number += '';
  let rgx = /(\d+)(\d{3})/;
  while (rgx.test(number)) number = number.replace(rgx, '$1' + delimeter + '$2');
  return number;
}
function PXGCert(pri) {
  if (pri <= 10000000) return "HÊN QUÁ! BẠN CHƯA BỊ SHOPEE GÂY NGHIỆN 😍";
  else if (pri <= 50000000) return "THÔI XONG! BẠN BẮT ĐẦU NGHIỆN SHOPEE RỒI 😂";
  else if (pri < 80000000) return "ỐI GIỜI ƠI! BẠN LÀ CON NGHIỆN SHOPEE CHÍNH HIỆU 😱";
  return "XÓA APP SHOPEE THÔI! BẠN NGHIỆN SHOPEE NẶNG QUÁ RỒI 😝";
}

// -------- Lọc trạng thái: chỉ Completed, bỏ Cancelled --------
function isCompleted(order) {
  const t1 = order?.status?.status_label?.text || '';
  const t2 = order?.status?.list_view_status_label?.text || '';
  const desc = order?.shipping?.tracking_info?.description || '';
  const label = (t1 + ' ' + t2 + ' ' + desc).toLowerCase();
  const isCancel = /cancel|cancelled|canceled|đã hủy|da huy|huy don/.test(label);
  const isComplete = /complete|completed|đã giao|giao hàng thành công/.test(label);
  return !isCancel && isComplete;
}

// -------- Chạy thống kê theo tháng, chỉ lấy đơn thành công --------
function xemBaoCaoThongKe_TheoThang(thang = 10, nam = (new Date()).getFullYear()) {
  // Reset
  tongDonHang = 0;
  tongTienTietKiem = 0;
  tongTienHang = 0;
  tongTienHangChuaGiam = 0;
  tongTienHoan = 0;
  tongSanPhamDaMua = 0;
  bangChiTiet = [];
  offset = 0;

  const { startSec, endSec } = getTimeRangeForMonth(thang, nam);

  function goiTrangTiep() {
    var xhttp = new XMLHttpRequest();
    xhttp.onreadystatechange = function () {
      if (this.readyState !== 4) return;
      if (this.status !== 200) {
        console.log('Lỗi gọi API Shopee, status=', this.status);
        return;
      }

      const json = JSON.parse(this.responseText);
      const orders = (json && json.data && json.data.details_list) || [];
      if (!orders.length) return inKetQua();

      let minCtimeTrongTrang = Number.POSITIVE_INFINITY;
      let demDonHopLeTrongThang = 0;

      orders.forEach(order => {
        const deliveredCtime = order?.shipping?.tracking_info?.ctime; // epoch giây
        if (typeof deliveredCtime === 'number') {
          if (deliveredCtime < minCtimeTrongTrang) minCtimeTrongTrang = deliveredCtime;

          // Lọc: trong khoảng tháng & trạng thái completed
          if (deliveredCtime >= startSec && deliveredCtime < endSec && isCompleted(order)) {
            demDonHopLeTrongThang++;
            tongDonHang += 1;

            // Tính tổng tiền (theo cách bạn đang dùng /100000)
            const final_total = order?.info_card?.final_total || 0;
            let t31 = final_total / 100000;
            let rp = (t31 / 100) * 20;
            if (rp > 40000) rp = 40000;
            tongTienHang += t31;
            tongTienHoan += rp;

            // Sản phẩm & tổng chưa giảm
            const orderId = order?.info_card?.order_id;
            const deliveredAt = toVNDate(deliveredCtime);
            // Thử lấy shop_name (ở mỗi order_list_card)
            const cards = order?.info_card?.order_list_cards || [];

            cards.forEach(card => {
              const shopName = card?.shop_info?.shop_name || '';
              const groups = (card?.product_info?.item_groups || []);
              groups.forEach(g => {
                const items = g?.items || [];
                items.forEach(data => {
                  const name = data?.name || '';
                  const model = data?.model_name || '';
                  const amount = data?.amount || 0;
                  const order_price = (data?.order_price || 0) / 100000;
                  const price_before_discount = (data?.price_before_discount || data?.item_price || 0) / 100000;

                  tongSanPhamDaMua += amount;
                  tongTienHangChuaGiam += order_price;

                  // Gom vào bảng chi tiết
                  bangChiTiet.push({
                    order_id: orderId,
                    delivered_at: deliveredAt,
                    shop: shopName,
                    product: name,
                    model: model,
                    qty: amount,
                    price: order_price,              // VND
                    price_before_discount: price_before_discount, // VND
                    status: 'Completed'
                  });
                });
              });
            });
          }
        }
      });

      tongTienTietKiem = tongTienHangChuaGiam - tongTienHang;

      offset += si;

      // Nếu bản ghi cũ nhất của trang đã trước đầu tháng, các trang sau càng cũ → dừng
      if (minCtimeTrongTrang < startSec) {
        inKetQua();
      } else {
        console.log(`+${demDonHopLeTrongThang} đơn hợp lệ tháng ${thang}/${nam}. Tiếp tục... (offset=${offset})`);
        goiTrangTiep();
      }
    };

    xhttp.open(
      "GET",
      "https://shopee.vn/api/v4/order/get_order_list?list_type=3&offset=" + offset + "&limit=" + si,
      true
    );
    xhttp.send();
  }

  function inKetQua() {
    console.log("================================");
    console.log(`%cBÁO CÁO THÁNG ${thang}/${nam} – CHỈ ĐƠN GIAO THÀNH CÔNG`, "font-size:18px; font-weight:700;");
    console.log("%c" + PXGCert(tongTienHang), "font-size:26px;");
    console.log("%c(1)Số tiền ĐÃ CHI (tháng này): " + "%c" + pxgPrice(tongTienHang) + " vnđ%c", "font-size: 20px;", "font-size: 26px; color:orange;font-weigth:700", "font-size: 20px;");
    console.log("================================");
    console.log("%c(2)Tổng đơn hàng (tháng này): " + "%c" + pxgPrice(tongDonHang) + " đơn hàng", "font-size: 20px;", "font-size: 20px; color:green");
    console.log("%c(3)Số lượng sản phẩm đã đặt: " + "%c" + pxgPrice(tongSanPhamDaMua) + " sản phẩm", "font-size: 20px;", "font-size: 20px; color:#fc0000");
    console.log("%c(4)Tổng tiền TIẾT KIỆM (tháng này): " + "%c" + pxgPrice(tongTienTietKiem) + " vnđ", "font-size: 18px;", "font-size: 18px; color:green");
    console.log("%c💰TỔNG TIỀN HOÀN (ước tính): " + "%c" + pxgPrice(tongTienHoan) + " vnđ", "font-size: 24px;", "font-size: 24px; color:orange;font-weigth:700");
    console.log("================================");
    console.log("%c👉Mua sắm nhận hoàn tiền đến 50% tại: " + "%chttps://riokupon.com", "font-size: 24px;", "font-size: 24px; color:orange;font-weigth:700");

    // In bảng chi tiết đơn + sản phẩm
    if (bangChiTiet.length) {
      // Hiển thị giá đẹp mắt (VND)
      const bangHienThi = bangChiTiet.map(r => ({
        'Order ID': r.order_id,
        'Giao lúc': r.delivered_at,
        'Shop': r.shop,
        'Sản phẩm': r.product,
        'Phân loại': r.model,
        'SL': r.qty,
        'Giá (VND)': pxgPrice(r.price),
        'Giá trước KM (VND)': pxgPrice(r.price_before_discount),
        'Trạng thái': r.status
      }));
      console.log('%c\n📄 DANH SÁCH ĐƠN + SẢN PHẨM (THÁNG NÀY):', 'font-weight:700;');
      console.table(bangHienThi);
    } else {
      console.log('Không có đơn giao thành công nào trong khoảng thời gian đã chọn.');
    }
  }

  // Bắt đầu
  goiTrangTiep();
}

// ===== GỌI CHẠY: tháng 10 năm hiện tại =====
xemBaoCaoThongKe_TheoThang(10);
