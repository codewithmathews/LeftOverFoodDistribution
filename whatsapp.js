const url = `https://api.whatsapp.com/send?phone=${contributorPhone}&text=${encodeURIComponent(message)}`;
window.open(url, "_blank");
