/* =========================================================================
   관리자 — 시연 데이터 내보내기 파일 만들기 (2026-12-07) ⚠️ 시연용. 서버 연결 때 지운다
   - API.adminExportData() 가 준 파일 목록을 zip 하나로 묶어 내려받게 한다 (외부 라이브러리 없음 · 압축 없이 묶기만)
   - zip 안 경로 = 저장소 경로 그대로 (assets/data/*.json · assets/data/news/{id}.html · assets/images/admin/*)
     + PHOTOS.txt(사진 파일 이름 ↔ 어느 메뉴·글) + README.txt(반영 방법)
   window.AdminExport = { download }
   ========================================================================= */
(() => {
  /* ---------- CRC32 ---------- */
  const CRC = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    CRC[n] = c >>> 0;
  }
  const crc32 = (u8) => {
    let c = 0xffffffff;
    for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };

  /** files: [{ path, data(문자열|Blob) }] → zip Blob (STORE 방식, 파일 이름 UTF-8) */
  async function makeZip(files) {
    const enc = new TextEncoder();
    const now = new Date();
    const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    const parts = [];
    const central = [];
    let offset = 0;
    for (const f of files) {
      const name = enc.encode(f.path);
      const data = typeof f.data === 'string' ? enc.encode(f.data) : new Uint8Array(await f.data.arrayBuffer());
      const crc = crc32(data);
      const head = new DataView(new ArrayBuffer(30));
      head.setUint32(0, 0x04034b50, true);
      head.setUint16(4, 20, true);
      head.setUint16(6, 0x0800, true); // UTF-8 이름
      head.setUint16(8, 0, true); // 압축 없음
      head.setUint16(10, dosTime, true);
      head.setUint16(12, dosDate, true);
      head.setUint32(14, crc, true);
      head.setUint32(18, data.length, true);
      head.setUint32(22, data.length, true);
      head.setUint16(26, name.length, true);
      head.setUint16(28, 0, true);
      parts.push(head, name, data);
      const cen = new DataView(new ArrayBuffer(46));
      cen.setUint32(0, 0x02014b50, true);
      cen.setUint16(4, 20, true);
      cen.setUint16(6, 20, true);
      cen.setUint16(8, 0x0800, true);
      cen.setUint16(10, 0, true);
      cen.setUint16(12, dosTime, true);
      cen.setUint16(14, dosDate, true);
      cen.setUint32(16, crc, true);
      cen.setUint32(20, data.length, true);
      cen.setUint32(24, data.length, true);
      cen.setUint16(28, name.length, true);
      cen.setUint32(42, offset, true);
      central.push(cen, name);
      offset += 30 + name.length + data.length;
    }
    const cenSize = central.reduce((s, p) => s + p.byteLength, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, cenSize, true);
    end.setUint32(16, offset, true);
    return new Blob([...parts, ...central, end], { type: 'application/zip' });
  }

  const stamp = () => {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
  };

  /** 내보내기 → zip 내려받기. 반환 { ok, count, photos } 또는 { ok:false, message } */
  async function download() {
    const res = await window.API.adminExportData();
    if (!res.ok) return { ok: false, message: res.error.message };
    const { files, photos, status } = res.data;
    const photoList = photos.length
      ? photos.map((p) => `${p.path}\t${p.board}\t${p.title}`).join('\n')
      : '(관리자에서 새로 고른 사진 없음)';
    const guide = [
      '화이트e치과 관리자 시연 데이터 내보내기',
      `만든 시각: ${new Date().toLocaleString('ko-KR')}`,
      `이 브라우저에서 수정한 메뉴: ${status.labels.length ? status.labels.join(', ') : '없음 (원본 그대로)'}`,
      '',
      '[반영 방법]',
      '1. 이 zip 을 개발 담당자에게 전달합니다.',
      '2. 안의 폴더 구조가 저장소와 같습니다 — assets/ 폴더를 저장소 assets/ 위에 덮어쓰면 됩니다.',
      '   - assets/data/*.json : 메뉴별 글 데이터 (팝업·공지사항·치과소식·치료사례·치과활동·FAQ)',
      '   - assets/data/news/*.html : 관리자에서 고친 치과소식 본문',
      '   - assets/images/admin/ : 관리자에서 새로 고른 사진 (목록은 PHOTOS.txt)',
      '3. develop 에 올리면 누가 열어도 같은 내용이 보입니다.',
      '4. 반영 후에는 관리자 대시보드에서 \'시연 데이터 초기화\'를 눌러 이 브라우저의 수정본을 지워 주세요.',
      '',
      '※ 상담문의·회원·관리자 계정은 개인정보라 내보내지 않습니다.',
    ].join('\n');
    const all = [
      ...files,
      { path: 'PHOTOS.txt', data: `파일\t메뉴\t글\n${photoList}\n` },
      { path: 'README.txt', data: `${guide}\n` },
    ];
    const blob = await makeZip(all);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `witee-admin-data-${stamp()}.zip`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    return { ok: true, count: files.length, photos: photos.length };
  }

  window.AdminExport = { download, makeZip };
})();
