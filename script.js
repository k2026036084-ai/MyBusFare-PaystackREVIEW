
function bookTicket(){
  alert("Ticket generated: ABC1234");
}
function validateTicket(){
  let code=document.getElementById("code").value;
  if(code==="ABC1234"){
    alert("VALID TICKET – Passenger boards");
  } else if(code==="CASH123"){
    alert("CASH PENDING – Collect payment");
  } else {
    alert("INVALID TICKET");
  }
}
