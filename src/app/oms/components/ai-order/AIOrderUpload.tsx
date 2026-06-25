import React from 'react';

import { Upload } from 'antd';
import type { UploadFile } from 'antd/es/upload';

import styles from './AIOrderUpload.module.css';
import { detectFileType, type UploadedFileInfo } from './types';
import { designTokens } from '@pane/web-core';


const WordIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="51" height="52" viewBox="0 0 51 52" fill="none">
    <g clipPath="url(#clip_w)"><path fillRule="evenodd" clipRule="evenodd" d="M25.5753 5.10437V18.6869C25.5753 19.5182 25.9055 20.3154 26.4934 20.9032C27.0812 21.491 27.8784 21.8213 28.7097 21.8213H42.2922V42.7174C42.2922 43.8258 41.8519 44.8888 41.0681 45.6726C40.2844 46.4563 39.2214 46.8966 38.113 46.8966H13.0376C11.9292 46.8966 10.8662 46.4563 10.0825 45.6726C9.29871 44.8888 8.8584 43.8258 8.8584 42.7174V9.2836C8.8584 8.1752 9.29871 7.11219 10.0825 6.32844C10.8662 5.54468 11.9292 5.10437 13.0376 5.10437H25.5753ZM29.8883 27.3567L28.7097 30.4974L27.7276 27.8791C26.9816 25.8898 24.169 25.8898 23.423 27.8791L22.4409 30.4974L21.2623 27.3567C21.0577 26.852 20.664 26.4472 20.1653 26.2284C19.6666 26.0096 19.1021 25.9942 18.5922 26.1854C18.0823 26.3767 17.6671 26.7594 17.4352 27.2522C17.2033 27.7449 17.173 28.3088 17.3506 28.8236L20.2886 36.6596C21.0346 38.6489 23.8472 38.6489 24.5932 36.6596L25.5753 34.0413L26.5574 36.6596C27.3034 38.6489 30.116 38.6489 30.862 36.6596L33.8 28.8236C33.9777 28.3088 33.9473 27.7449 33.7154 27.2522C33.4835 26.7594 33.0683 26.3767 32.5584 26.1854C32.0485 25.9942 31.484 26.0096 30.9853 26.2284C30.4866 26.4472 30.0929 26.852 29.8883 27.3567ZM29.7545 5.19422C30.5462 5.36214 31.2722 5.75631 31.8441 6.32888L41.0677 15.5524C41.6403 16.1244 42.0344 16.8503 42.2024 17.642H29.7545V5.19422Z" fill="url(#paint_w)" /></g>
    <defs><linearGradient id="paint_w" x1="36.4033" y1="120.033" x2="-0.570747" y2="7.6441" gradientUnits="userSpaceOnUse"><stop stopColor="designTokens.blue60" /><stop offset="1" stopColor="designTokens.blue60" /></linearGradient><clipPath id="clip_w"><rect width="50.1507" height="50.1507" fill="white" transform="translate(0.5 0.924622)" /></clipPath></defs>
  </svg>
);

const ExcelIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="51" height="52" viewBox="0 0 51 52" fill="none">
    <path fillRule="evenodd" clipRule="evenodd" d="M26.2176 5.34979V18.9323C26.2177 19.7115 26.5079 20.4627 27.0318 21.0395C27.5557 21.6163 28.2756 21.9773 29.0512 22.0521L29.3521 22.0667H42.9345V42.9628C42.9349 44.0172 42.5367 45.0327 41.8197 45.8059C41.1028 46.579 40.1202 47.0525 39.0688 47.1316L38.7553 47.1421H13.68C12.6256 47.1424 11.6101 46.7442 10.8369 46.0273C10.0638 45.3103 9.59026 44.3277 9.51118 43.2763L9.50073 42.9628V9.52902C9.5004 8.47465 9.89861 7.45912 10.6155 6.686C11.3325 5.91288 12.3151 5.43932 13.3665 5.36024L13.68 5.34979H26.2176ZM24.0026 27.343C23.6275 26.9642 23.1217 26.7432 22.5889 26.7251C22.0561 26.707 21.5366 26.8933 21.1366 27.2457C20.7366 27.5982 20.4865 28.0902 20.4373 28.621C20.3882 29.1519 20.5439 29.6814 20.8724 30.1013L21.0458 30.2977L23.2608 32.5148L21.0458 34.7298C20.6671 35.1049 20.4461 35.6107 20.428 36.1435C20.4099 36.6763 20.5962 37.1958 20.9486 37.5958C21.3011 37.9958 21.7931 38.246 22.3239 38.2951C22.8547 38.3442 23.3843 38.1885 23.8041 37.86L24.0006 37.6866L26.2176 35.4716L28.4326 37.6866C28.8078 38.0653 29.3135 38.2863 29.8463 38.3044C30.3792 38.3225 30.8987 38.1362 31.2987 37.7838C31.6987 37.4313 31.9488 36.9393 31.9979 36.4085C32.047 35.8777 31.8914 35.3481 31.5629 34.9283L31.3894 34.7318L29.1744 32.5169L31.3894 30.2977C31.7642 29.9216 31.9818 29.4171 31.998 28.8864C32.0142 28.3557 31.8278 27.8388 31.4767 27.4406C31.1255 27.0424 30.636 26.7928 30.1075 26.7424C29.579 26.6921 29.0511 26.8448 28.6311 27.1695L28.4347 27.343L26.2176 29.558L24.0026 27.343ZM30.3969 5.43965C31.0726 5.5831 31.7022 5.89181 32.2295 6.33818L32.4865 6.57431L41.71 15.7979C42.1996 16.2871 42.5601 16.8902 42.759 17.5531L42.8426 17.8875H30.3969V5.43965Z" fill="url(#paint_e)" />
    <defs><linearGradient id="paint_e" x1="26.2176" y1="5.34979" x2="26.2176" y2="47.1421" gradientUnits="userSpaceOnUse"><stop stopColor="designTokens.supportSuccess" /><stop offset="1" stopColor="designTokens.supportSuccess" /></linearGradient></defs>
  </svg>
);

const PdfIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="51" height="52" viewBox="0 0 51 52" fill="none">
    <g clipPath="url(#clip_p)"><path fillRule="evenodd" clipRule="evenodd" d="M25.8768 5.10437V18.6869C25.8768 19.5182 26.2071 20.3154 26.7949 20.9032C27.3827 21.491 28.1799 21.8213 29.0112 21.8213H42.5937V42.7174C42.5937 43.8258 42.1534 44.8888 41.3697 45.6726C40.5859 46.4563 39.5229 46.8966 38.4145 46.8966H13.3391C12.2307 46.8966 11.1677 46.4563 10.384 45.6726C9.60022 44.8888 9.15991 43.8258 9.15991 42.7174V9.2836C9.15991 8.1752 9.60022 7.11219 10.384 6.32844C11.1677 5.54468 12.2307 5.10437 13.0371 5.10437H25.8768ZM23.8102 25.6829C23.3096 28.8653 21.6453 31.7486 19.1399 33.7739C17.2864 35.27 18.9811 38.2059 21.2044 37.3513C24.2111 36.1939 27.5404 36.1939 30.5471 37.3513C32.7705 38.208 34.4651 35.2721 32.6116 33.7739C30.1064 31.7485 28.4421 28.8653 27.9414 25.6829C27.5715 23.33 24.1801 23.3279 23.8102 25.6829ZM25.8768 30.8129L27.561 33.7258H24.1968L25.8768 30.8129ZM30.056 5.19422C30.8478 5.36214 31.5737 5.75631 32.1457 6.32888L41.3692 15.5524C41.9418 16.1244 42.336 16.8503 42.5039 17.6421H30.056V5.19422Z" fill="url(#paint_p)" /></g>
    <defs><linearGradient id="paint_p" x1="25.8768" y1="5.10437" x2="34.6516" y2="78.6579" gradientUnits="userSpaceOnUse"><stop stopColor="designTokens.supportError" /><stop offset="1" stopColor="designTokens.supportError" /></linearGradient><clipPath id="clip_p"><rect width="50.1507" height="50.1507" fill="white" transform="translate(0.801514 0.924622)" /></clipPath></defs>
  </svg>
);

interface AIOrderUploadProps {
  onFilesSelected: (fileInfos: UploadedFileInfo[]) => void;
}

export default function AIOrderUpload({ onFilesSelected }: AIOrderUploadProps) {
  const handleBeforeUpload = (file: File) => {
    const fileType = detectFileType(file);
    const objectUrl = fileType === 'image' ? URL.createObjectURL(file) : '';
    onFilesSelected([{ file, fileType, objectUrl, fileName: file.name }]);
    return false; // 阻止自动上传
  };

  return (
    <Upload beforeUpload={handleBeforeUpload} showUploadList={false} accept="image/*,.xls,.xlsx,.pdf,.doc,.docx" multiple>
      <div className={styles.uploadContainer}>
        <div className={styles.uploadContent}>
          <div className={styles.iconRow}><WordIcon /><ExcelIcon /><PdfIcon /></div>
          <div className={styles.uploadTitle}><span className={styles.uploadTitleLink}>点击上传</span> / 拖拽文件到此处上传</div>
          <div className={styles.uploadHint}><div>支持Excel、图片，提取订单信息</div><div>建议上传文件大小不超过20M</div></div>
        </div>
      </div>
    </Upload>
  );
}
